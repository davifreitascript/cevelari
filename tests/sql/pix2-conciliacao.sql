-- Run in a disposable staging DB only, after phases 1-4. Requires one seeded
-- contribution using fictitious data. All changes are rolled back.
begin;
do $$
declare d public.contribuicoes_pix_direto%rowtype;
  a uuid; e uuid; c uuid; c2 uuid;
  hash text := repeat('a',64);
  result text;
begin
  select * into d from public.contribuicoes_pix_direto limit 1;
  if not found then raise exception 'Seed one fictitious contribution'; end if;
  d.id := gen_random_uuid(); d.txid := left(replace(d.id::text,'-',''),25);
  d.recuperacao_hash := encode(extensions.gen_random_bytes(32),'hex');
  d.ambiente := 'teste'; d.valor_centavos := 1500;
  d.status := 'aguardando_pagamento'; d.confirmado_em := null;
  d.confirmado_por := null; d.referencia_bancaria := null;
  d.criado_em := now()-interval '1 hour';
  insert into public.contribuicoes_pix_direto select (d).*;
  insert into celevari_private.pix2_conexoes_bancarias(formando_id,chave_id,chave_atualizada_em,
    ambiente,provedor,modalidade,conta_ref_hash,estado,validada_em,autorizacao_ate)
  values(d.formando_id,d.chave_id,d.chave_atualizada_em,'teste','fixture','api_pix',hash,'ativa',
    now()-interval '2 hours',now()+interval '1 day') returning id into a;
  insert into celevari_private.pix2_eventos_bancarios(conexao_id,ambiente,evento_externo_id,tipo,payload_sha256)
  values(a,'teste','fixture-consulta','consulta',hash) returning id into e;
  insert into celevari_private.pix2_creditos_bancarios(conexao_id,ambiente,conta_ref_hash,evento_consulta_id,
    end_to_end_id,txid,valor_centavos,recebido_em,consultado_em)
  values(a,'teste',hash,e,'TESTE-'||replace(gen_random_uuid()::text,'-',''),d.txid,1500,now(),now()) returning id into c;
  select resultado into result from celevari_private.pix2_avaliar_credito(c);
  if result is distinct from 'candidato' then raise exception 'Unexpected candidate result %',result; end if;

  -- Repeated event and bank reference fail without altering the original rows.
  begin
    insert into celevari_private.pix2_eventos_bancarios(conexao_id,ambiente,evento_externo_id,tipo,payload_sha256)
    values(a,'teste','fixture-consulta','consulta',hash);
    raise exception 'Duplicate event accepted';
  exception when unique_violation then null; end;
  begin
    insert into celevari_private.pix2_creditos_bancarios(conexao_id,ambiente,conta_ref_hash,evento_consulta_id,
      end_to_end_id,txid,valor_centavos,recebido_em,consultado_em)
    select conexao_id,ambiente,conta_ref_hash,evento_consulta_id,end_to_end_id,txid,valor_centavos,recebido_em,consultado_em
    from celevari_private.pix2_creditos_bancarios where id=c;
    raise exception 'Duplicate E2E accepted';
  exception when unique_violation then null; end;
  begin
    update celevari_private.pix2_creditos_bancarios set valor_centavos=1 where id=c;
    raise exception 'Evidence overwritten';
  exception when sqlstate '22023' then null; end;

  insert into celevari_private.pix2_creditos_bancarios(conexao_id,ambiente,conta_ref_hash,evento_consulta_id,
    end_to_end_id,txid,valor_centavos,recebido_em,consultado_em)
  values(a,'teste',hash,e,'TESTE-'||replace(gen_random_uuid()::text,'-',''),d.txid,1500,now(),now()) returning id into c2;
  select resultado into result from celevari_private.pix2_avaliar_credito(c);
  if result is distinct from 'multiplos_creditos' then raise exception 'Repeated QR not flagged: %',result; end if;

  insert into celevari_private.pix2_devolucoes_bancarias(credito_id,ambiente,referencia_devolucao,valor_centavos,ocorrido_em)
  values(c,'teste','fixture-'||gen_random_uuid()::text,100,now());
  select resultado into result from celevari_private.pix2_avaliar_credito(c);
  if result is distinct from 'devolucao_identificada' then raise exception 'Refund not flagged: %',result; end if;

  update celevari_private.pix2_conexoes_bancarias set estado='revogada' where id=a;
  select resultado into result from celevari_private.pix2_avaliar_credito(c);
  if result is distinct from 'conexao_indisponivel' then raise exception 'Revocation not flagged: %',result; end if;
  begin
    update celevari_private.pix2_conexoes_bancarias set estado='ativa' where id=a;
    raise exception 'Revoked authorization reactivated';
  exception when sqlstate '22023' then null; end;

  if not exists(select 1 from celevari_private.pix2_auditoria where entidade='credito' and entidade_id=c)
     or not exists(select 1 from public.contribuicoes_pix_direto where id=d.id and status='aguardando_pagamento')
     or has_table_privilege('authenticated','celevari_private.pix2_creditos_bancarios','SELECT')
     or has_table_privilege('service_role','celevari_private.pix2_creditos_bancarios','INSERT')
     or has_function_privilege('authenticated','celevari_private.pix2_avaliar_credito(uuid)','EXECUTE')
     then raise exception 'Audit, payment state or permissions invalid'; end if;
end $$;
rollback;

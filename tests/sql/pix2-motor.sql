-- Staging only. Complete migrations 1–5 and seed a fictitious contribution.
begin;
do $$
declare d public.contribuicoes_pix_direto%rowtype;
  a uuid; credit uuid; r jsonb; ref text:='TESTE-'||replace(gen_random_uuid()::text,'-','');
  hash text:=repeat('a',64); n integer;
  bank_time timestamptz:=now()-interval '1 minute';
begin
  select * into d from public.contribuicoes_pix_direto limit 1;
  if not found then raise exception 'Seed fictitious contribution'; end if;
  d.id:=gen_random_uuid(); d.txid:=left(replace(d.id::text,'-',''),25);
  d.recuperacao_hash:=encode(extensions.gen_random_bytes(32),'hex');
  d.ambiente:='teste'; d.valor_centavos:=1500; d.status:='aguardando_pagamento';
  d.confirmado_em:=null; d.confirmado_por:=null; d.referencia_bancaria:=null;
  d.criado_em:=now()-interval '1 hour';
  insert into public.contribuicoes_pix_direto select (d).*;
  insert into celevari_private.pix2_conexoes_bancarias(formando_id,chave_id,chave_atualizada_em,ambiente,
    provedor,modalidade,conta_ref_hash,estado,validada_em,autorizacao_ate)
  values(d.formando_id,d.chave_id,d.chave_atualizada_em,'teste','fixture','api_pix',hash,'ativa',now()-interval '2 hours',now()+interval '1 hour') returning id into a;
  begin
    perform celevari_private.pix2_motor_importar(a,'fixture',hash,'event1',ref,d.txid,1500,bank_time,'[]');
    raise exception 'Disabled motor accepted data';
  exception when sqlstate '22023' then if sqlerrm<>'PIX2_MOTOR_DESABILITADO' then raise; end if; end;
  insert into celevari_private.pix2_motor_habilitacoes(conexao_id,habilitada,permitido_ate) values(a,true,now()+interval '1 hour');
  r:=celevari_private.pix2_motor_importar(a,'fixture',hash,'event1',ref,d.txid,1500,bank_time,'[]');
  credit:=(r->>'credito_id')::uuid;
  if r->>'resultado'<>'candidato' or r->>'repetido'<>'false' then raise exception 'Unexpected first result %',r; end if;
  r:=celevari_private.pix2_motor_importar(a,'fixture',hash,'event1',ref,d.txid,1500,bank_time,'[]');
  if (r->>'credito_id')::uuid<>credit or r->>'repetido'<>'true' then raise exception 'Retry not idempotent'; end if;
  select count(*) into n from celevari_private.pix2_conciliacoes where credito_id=credit;
  if n<>1 then raise exception 'Duplicate observation'; end if;
  begin
    perform celevari_private.pix2_motor_importar(a,'fixture',hash,'event1',ref,d.txid,1400,bank_time,'[]');
    raise exception 'Conflicting event accepted';
  exception when sqlstate '22023' then if sqlerrm<>'PIX2_EVENTO_CONFLITANTE' then raise; end if; end;
  r:=celevari_private.pix2_motor_importar(a,'fixture',hash,'event2','TESTE-'||replace(gen_random_uuid()::text,'-',''),d.txid,1500,bank_time,'[]');
  if r->>'resultado'<>'multiplos_creditos' or
     (select resultado from celevari_private.pix2_conciliacoes where credito_id=credit order by avaliado_em desc,id desc limit 1)<>'multiplos_creditos'
     then raise exception 'Multiple credits not reviewed'; end if;
  r:=celevari_private.pix2_motor_importar(a,'fixture',hash,'event3',ref,d.txid,1500,bank_time,
    jsonb_build_array(jsonb_build_object('referencia','refund-'||d.id::text,'valor_centavos',100,
      'ocorrido_em',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))));
  if r->>'resultado'<>'devolucao_identificada' then raise exception 'Refund not reviewed'; end if;
  if (select status from public.contribuicoes_pix_direto where id=d.id)<>'aguardando_pagamento'
     or has_function_privilege('authenticated','public.pix2_motor_contexto(uuid)','execute')
     or has_function_privilege('anon','public.pix2_motor_importar(uuid,text,text,text,text,text,bigint,timestamptz,jsonb)','execute')
     then raise exception 'Unexpected payment or permission'; end if;
end $$;
rollback;

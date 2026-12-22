-- Run ONLY in a disposable staging DB after applying the migration.
-- A seeded contribution is required. All test changes roll back.
begin;
do $$
declare d public.contribuicoes_pix_direto%rowtype;
        altered public.contribuicoes_pix_direto%rowtype;
        r celevari_private.pix2_integridade%rowtype;
        next_version integer;
begin
  select * into d from public.contribuicoes_pix_direto limit 1;
  if not found then raise exception 'Seed one contribution before running this test'; end if;
  d.id := gen_random_uuid();
  d.txid := left(replace(d.id::text,'-',''),25);
  d.recuperacao_hash := encode(extensions.gen_random_bytes(32),'hex');
  d.status := 'aguardando_pagamento';
  d.confirmado_em := null;
  d.confirmado_por := null;
  d.referencia_bancaria := null;
  d.criado_em := now();
  insert into public.contribuicoes_pix_direto select (d).*;
  select * into r from celevari_private.pix2_integridade where contribuicao_id=d.id;
  if not found or r.legado or octet_length(r.assinatura)<>32 or
     not celevari_private.pix2_integridade_valida(d) then raise exception 'New signature invalid'; end if;
  altered := d;
  altered.valor_centavos := d.valor_centavos+1;
  if celevari_private.pix2_integridade_valida(altered) then raise exception 'Amount tampering accepted'; end if;
  altered := d; altered.chave_snapshot := d.chave_snapshot||'X';
  if celevari_private.pix2_integridade_valida(altered) then raise exception 'Recipient tampering accepted'; end if;
  altered := d; altered.txid := 'INVALID';
  if celevari_private.pix2_integridade_valida(altered) then raise exception 'TXID tampering accepted'; end if;
  altered := d; altered.id := gen_random_uuid();
  altered.txid := left(replace(altered.id::text,'-',''),25);
  begin
    insert into public.contribuicoes_pix_direto select (altered).*;
    raise exception 'Duplicate token accepted';
  exception when unique_violation then null;
  end;
  next_version := celevari_private.pix2_rotacionar_chave();
  if next_version<=r.versao or not celevari_private.pix2_integridade_valida(d) then
    raise exception 'Key rotation broke previous signature';
  end if;
  altered.recuperacao_hash := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.contribuicoes_pix_direto select (altered).*;
  if not exists(select 1 from celevari_private.pix2_integridade where contribuicao_id=altered.id and versao=next_version)
    or not celevari_private.pix2_integridade_valida(altered) then raise exception 'New version not used'; end if;
  if exists(select 1 from public.contribuicoes_pix_direto c left join celevari_private.pix2_integridade s on s.contribuicao_id=c.id where s.contribuicao_id is null)
    then raise exception 'Unsigned/unclassified contribution'; end if;
  if has_table_privilege('authenticated','celevari_private.pix2_integridade','SELECT')
     or has_table_privilege('anon','celevari_private.pix2_chaves','SELECT')
     or has_function_privilege('authenticated','celevari_private.pix2_rotacionar_chave()','EXECUTE')
     or has_function_privilege('authenticated','public.confirmar_pix_direto_assistido(uuid,boolean)','EXECUTE')
     or has_function_privilege('authenticated','public.confirmar_recebimento_pix_direto(uuid,text,bigint,text,boolean)','EXECUTE')
     then raise exception 'Unexpected permission'; end if;
end $$;
rollback;

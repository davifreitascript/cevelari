-- ONLY disposable staging after Pix 2.0 migrations and fixture seed. No financial proof is inferred.
begin;
do $$
declare d public.contribuicoes_pix_direto%rowtype; s text;
begin
  select * into d from public.contribuicoes_pix_direto where ambiente='teste' limit 1;
  if not found then raise exception 'Seed fictitious test contribution'; end if;
  d.id:=gen_random_uuid(); d.txid:=left(replace(d.id::text,'-',''),25);
  d.recuperacao_hash:=encode(extensions.gen_random_bytes(32),'hex');
  d.status:='aguardando_pagamento'; d.confirmado_em:=null; d.confirmado_por:=null;
  d.referencia_bancaria:=null; d.criado_em:=now();
  insert into public.contribuicoes_pix_direto select (d).*;
  begin
    perform public.pix2_informar_pagamento(d.id,repeat('0',64));
    raise exception 'Wrong token accepted';
  exception when sqlstate '22023' then null; end;
  s:=public.pix2_informar_pagamento(d.id,d.recuperacao_hash);
  if s is distinct from 'pendente' or public.pix2_informar_pagamento(d.id,d.recuperacao_hash) is distinct from 'pendente'
     or (select count(*) from celevari_private.pix2_declaracoes where contribuicao_id=d.id)<>1
     or not exists(select 1 from public.contribuicoes_pix_direto where id=d.id and status='aguardando_pagamento')
     or not celevari_private.pix2_integridade_valida(d)
     then raise exception 'Declaration is not idempotent or mutated contribution'; end if;
  if has_table_privilege('authenticated','celevari_private.pix2_declaracoes','SELECT')
    or has_function_privilege('anon','public.pix2_informar_pagamento(uuid,text)','EXECUTE')
    or has_function_privilege('authenticated','public.pix2_informar_pagamento(uuid,text)','EXECUTE')
    or has_function_privilege('anon','public.pix2_decidir_declaracao(uuid,boolean,text,text,boolean)','EXECUTE')
    or has_function_privilege('service_role','public.pix2_decidir_declaracao(uuid,boolean,text,text,boolean)','EXECUTE')
    then raise exception 'Unexpected declaration permissions'; end if;
  begin
    perform public.pix2_decidir_declaracao(d.id,true,'TESTE-12345678','Conferência fictícia',true);
    raise exception 'Decision without admin session accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;

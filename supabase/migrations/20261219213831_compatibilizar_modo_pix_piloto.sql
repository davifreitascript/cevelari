set local lock_timeout = '3s';
do $$
begin
 if not exists(select from pg_constraint where conrelid='public.config_pix_direto'::regclass and conname='pix10_modo_restrito' and convalidated)
 or not exists(select from pg_index where indexrelid='public.pix10_um_registro_real'::regclass and indisunique and indisvalid)
 or not exists(select from pg_constraint where conrelid='public.contribuicoes_pix_direto'::regclass and convalidated and pg_get_constraintdef(oid) like '%producao%formando_id%valor_centavos = 100)%')
 then raise exception 'Proteções do piloto ausentes'; end if;
end $$;
alter table public.config_pix_direto
 add constraint pix_piloto_exige_formando check (modo <> 'producao' or piloto_formando_id is not null),
 drop constraint pix091_apenas_teste;
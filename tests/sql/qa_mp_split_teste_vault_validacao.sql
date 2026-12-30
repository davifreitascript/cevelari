begin;
do $$ declare n integer; begin
 if not public.mp_split_teste_salvar_conexao('987654321','teste_acesso','teste_refresh',clock_timestamp()+interval '1 day') then raise exception 'falha ao gravar'; end if;
 if not public.mp_split_teste_salvar_conexao('987654321','teste_acesso2','teste_refresh2',clock_timestamp()+interval '2 days') then raise exception 'falha ao atualizar'; end if;
 select count(*) into n from mp_split_teste.conexoes c join vault.decrypted_secrets v on v.id=c.segredo_id where c.vendedor_id='987654321' and v.decrypted_secret::jsonb->>'access_token'='teste_acesso2';
 if n<>1 then raise exception 'vault nao atualizado'; end if;
 if public.mp_split_teste_salvar_conexao('123','', 'refresh',clock_timestamp()+interval '1 day') then raise exception 'token vazio aceito'; end if;
end $$;
rollback;
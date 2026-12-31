-- Executar exclusivamente em transação isolada com as tabelas/funções de pré-requisito.
do $$ begin
 if current_setting('celevari.qa_moderadores_perfis',true) is distinct from 'isolado' then raise exception 'QA exige ambiente isolado';end if;
end $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('99400000-0000-4000-8000-000000000001','qa-lista-admin@example.invalid',now()),
 ('99400000-0000-4000-8000-000000000002','qa-lista-mod@example.invalid',now()),
 ('99400000-0000-4000-8000-000000000003','qa-lista-semperfil@example.invalid',now()),
 ('99400000-0000-4000-8000-000000000004','qa-lista-inativo@example.invalid',now());
insert into public.administradores(user_id) values('99400000-0000-4000-8000-000000000001');
insert into auth.sessions(id,user_id,aal,not_after) values
 ('99500000-0000-4000-8000-000000000001','99400000-0000-4000-8000-000000000001','aal2',now()+interval '1 hour'),
 ('99500000-0000-4000-8000-000000000002','99400000-0000-4000-8000-000000000002','aal2',now()+interval '1 hour');
insert into celevari_access_private.moderadores(user_id,ativo) values
 ('99400000-0000-4000-8000-000000000002',true),
 ('99400000-0000-4000-8000-000000000003',true),
 ('99400000-0000-4000-8000-000000000004',false);
insert into celevari_access_private.perfis_admin(id,user_id,nome,username,avatar_path,capa_path,publicado) values
 ('99600000-0000-4000-8000-000000000002','99400000-0000-4000-8000-000000000002','Moderador QA','mod_qa','99600000-0000-4000-8000-000000000002/99700000-0000-4000-8000-000000000001.jpg','99600000-0000-4000-8000-000000000002/99700000-0000-4000-8000-000000000002.jpg',false),
 ('99600000-0000-4000-8000-000000000004','99400000-0000-4000-8000-000000000004','Removido QA','rem_qa','99600000-0000-4000-8000-000000000004/99700000-0000-4000-8000-000000000004.jpg',null,false);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"99400000-0000-4000-8000-000000000001","role":"authenticated","session_id":"99500000-0000-4000-8000-000000000001","aal":"aal2"}',true);
do $$ begin
 assert public.is_admin_mfa();
 assert (select count(*)=3 from public.moderadores_perfis_listar());
 assert (select nome='Moderador QA' and not publicado and avatar_path is not null from public.moderadores_perfis_listar() where email='qa-lista-mod@example.invalid');
 assert (select perfil_id is null from public.moderadores_perfis_listar() where email='qa-lista-semperfil@example.invalid');
 assert (select perfil_id is null and nome is null and avatar_path is null from public.moderadores_perfis_listar() where email='qa-lista-inativo@example.invalid');
 assert celevari_access_private.admin_midia_leitura('99600000-0000-4000-8000-000000000002/99700000-0000-4000-8000-000000000001.jpg');
 assert not celevari_access_private.admin_midia_leitura('99600000-0000-4000-8000-000000000002/99700000-0000-4000-8000-000000000002.jpg');
 assert not celevari_access_private.admin_midia_leitura('99600000-0000-4000-8000-000000000002/99700000-0000-4000-8000-000000000099.jpg');
 assert not celevari_access_private.admin_midia_leitura('99600000-0000-4000-8000-000000000004/99700000-0000-4000-8000-000000000004.jpg');
end $$;
select set_config('request.jwt.claims','{"sub":"99400000-0000-4000-8000-000000000001","role":"authenticated","session_id":"99500000-0000-4000-8000-000000000001","aal":"aal1"}',true);
do $$ begin
 begin perform public.moderadores_perfis_listar();raise exception 'sem MFA';exception when insufficient_privilege then null;end;
 assert not celevari_access_private.admin_midia_leitura('99600000-0000-4000-8000-000000000002/99700000-0000-4000-8000-000000000001.jpg');
end $$;
select set_config('request.jwt.claims','{"sub":"99400000-0000-4000-8000-000000000002","role":"authenticated","session_id":"99500000-0000-4000-8000-000000000002","aal":"aal2"}',true);
do $$ begin
 begin perform public.moderadores_perfis_listar();raise exception 'moderador acessou lista';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 assert not has_function_privilege('anon','public.moderadores_perfis_listar()','execute');
end $$;

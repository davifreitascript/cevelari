-- Somente ambiente isolado, dentro da transação de QA.
do $$ begin
 if current_setting('celevari.qa_moderacao',true) is distinct from 'isolado' then
  raise exception 'QA exige transação isolada explicitamente marcada';
 end if;
end $$;

-- Dados sintéticos exclusivos da transação.
insert into auth.users(id,email,email_confirmed_at) values
 ('91000000-0000-4000-8000-000000000001','qa-moderacao-a@example.invalid',now()),
 ('91000000-0000-4000-8000-000000000002','qa-moderacao-b@example.invalid',now()),
 ('91000000-0000-4000-8000-000000000003','qa-moderacao-admin@example.invalid',now()),
 ('91000000-0000-4000-8000-000000000004','qa-moderacao-visitante@example.invalid',now());
insert into auth.sessions(id,user_id,aal,not_after) values
 ('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','aal2',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000002','91000000-0000-4000-8000-000000000002','aal2',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000003','aal2',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000004','91000000-0000-4000-8000-000000000004','aal1',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000005','91000000-0000-4000-8000-000000000003','aal1',now()+interval '1 hour'),
 ('92000000-0000-4000-8000-000000000006','91000000-0000-4000-8000-000000000001','aal1',now()+interval '1 hour');
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at) values
 ('95000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','totp','verified',now(),now()),
 ('95000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000003','totp','verified',now(),now());
insert into public.administradores(user_id) values ('91000000-0000-4000-8000-000000000003');
insert into public.aceites_legais_visitantes(user_id,termos_versao,privacidade_versao) values ('91000000-0000-4000-8000-000000000004','1.5','1.5');
insert into public.formandos(id,nome,curso,auth_user_id,publicado) values
 ('93000000-0000-4000-8000-000000000001','Ana Teste','Curso QA','91000000-0000-4000-8000-000000000001',true),
 ('93000000-0000-4000-8000-000000000002','Nome Teste','Curso QA','91000000-0000-4000-8000-000000000002',true);
insert into public.perfis_formandos(formando_id,bio,avatar_path) values
 ('93000000-0000-4000-8000-000000000001','Bio histórica','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000000.jpg'),
 ('93000000-0000-4000-8000-000000000002','porra',null);
insert into celevari_access_private.perfis_admin(id,user_id,nome,publicado) values ('93000000-0000-4000-8000-000000000003','91000000-0000-4000-8000-000000000003','Equipe Teste',true);

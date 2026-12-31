-- Executar apenas em uma transação de homologação previamente marcada e com fixtures.
do $$ begin if current_setting('celevari.qa_moderacao',true) is distinct from 'isolado' then raise exception 'QA exige ambiente isolado';end if;end $$;

-- Executar somente em banco de homologação com fixtures sintéticos e ROLLBACK.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin
 assert public.is_admin_mfa();
 assert public.moderadores_alterar('qa-moderacao-a@example.invalid',true);
 assert (select count(*)=1 from public.moderadores_listar());
end $$;
reset role;
insert into celevari_access_private.moderacao_midias(usuario_id,perfil_id,bucket,caminho,destino) values
 ('91000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001','perfis-formandos','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg','avatar'),
 ('91000000-0000-4000-8000-000000000002','93000000-0000-4000-8000-000000000002','perfis-formandos','93000000-0000-4000-8000-000000000002/94000000-0000-4000-8000-000000000002.jpg','avatar'),
 ('91000000-0000-4000-8000-000000000003','93000000-0000-4000-8000-000000000003','perfis-administradores','93000000-0000-4000-8000-000000000003/94000000-0000-4000-8000-000000000003.jpg','avatar');
insert into celevari_access_private.moderacao_denuncias(denunciante,perfil_id,motivo) values
 ('91000000-0000-4000-8000-000000000004','93000000-0000-4000-8000-000000000002','ofensa'),
 ('91000000-0000-4000-8000-000000000004','93000000-0000-4000-8000-000000000003','ofensa'),
 ('91000000-0000-4000-8000-000000000004','93000000-0000-4000-8000-000000000001','ofensa');
select set_config('qa.midia_propria',(select id::text from celevari_access_private.moderacao_midias where usuario_id='91000000-0000-4000-8000-000000000001'),true);
select set_config('qa.midia_alvo',(select id::text from celevari_access_private.moderacao_midias where usuario_id='91000000-0000-4000-8000-000000000002'),true);
select set_config('qa.denuncia_admin',(select id::text from celevari_access_private.moderacao_denuncias where perfil_id='93000000-0000-4000-8000-000000000003'),true);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000006","aal":"aal1"}',true);
do $$ begin
 assert public.is_moderador() and not public.is_moderador_mfa() and not public.is_admin();
 begin perform public.moderacao_admin_listar();raise exception 'fila sem MFA';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
do $$ declare d jsonb; id uuid; begin
 assert public.is_moderador_mfa() and not public.is_admin_mfa();
 assert public.admin_perfil_meu()->'formando'->>'curso'='Moderador';
 assert (select nivel='moderador' from public.selos_perfis(array['93000000-0000-4000-8000-000000000001'::uuid],false));
 d:=public.moderacao_admin_listar();
 assert jsonb_array_length(d->'midias')=1 and jsonb_array_length(d->'denuncias')=1;
 assert not public.moderacao_revisor_midia(current_setting('qa.midia_propria')::uuid);
 assert public.moderacao_revisor_midia(current_setting('qa.midia_alvo')::uuid);
 assert not public.moderacao_admin_encerrar(current_setting('qa.denuncia_admin')::uuid);
 id:=(d->'denuncias'->0->>'id')::uuid;
 assert public.moderacao_advertir(id);
 assert not public.moderacao_advertir(id);
 begin perform public.moderadores_alterar('qa-moderacao-b@example.invalid',true);raise exception 'escalada';exception when insufficient_privilege then null;end;
 begin perform public.moderacao_admin_termo('qaabc',true);raise exception 'termo editado';exception when raise_exception then assert sqlerrm='MODERACAO_ACESSO_NEGADO';end;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
do $$ begin assert (select count(*)=1 from public.minhas_advertencias());assert not public.is_moderador();end $$;
reset role;
set local role service_role;
do $$ begin assert not public.moderacao_decidir_midia(current_setting('qa.midia_propria')::uuid,false,'91000000-0000-4000-8000-000000000001');assert public.moderacao_decidir_midia(current_setting('qa.midia_alvo')::uuid,false,'91000000-0000-4000-8000-000000000001');end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin assert public.moderadores_alterar('qa-moderacao-a@example.invalid',false);end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
do $$ begin assert not public.is_moderador_mfa();begin perform public.moderacao_admin_listar();raise exception 'cargo revogado ainda ativo';exception when insufficient_privilege then null;end;end $$;
reset role;

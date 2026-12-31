-- Somente ambiente isolado, dentro da transação de QA.
do $$ begin
 if current_setting('celevari.qa_moderacao',true) is distinct from 'isolado' then
  raise exception 'QA exige transação isolada explicitamente marcada';
 end if;
end $$;

-- A moderação não retroage nem impede edição de outro atributo histórico.
update public.perfis_formandos set posicao_capa=51 where formando_id='93000000-0000-4000-8000-000000000002';
do $$ begin
 assert (select bio='porra' from public.perfis_formandos where formando_id='93000000-0000-4000-8000-000000000002');
 -- A identidade original também passa por filtro.
 begin
  update public.formandos set nome='p o r r a' where id='93000000-0000-4000-8000-000000000001';
  raise exception 'nome não bloqueado';
 exception when sqlstate '22023' then assert sqlerrm='MODERACAO_TEXTO_REJEITADO'; end;
end $$;
-- Simulação somente de metadados Storage no banco transacional; nenhum arquivo real.
insert into storage.objects(bucket_id,name) values
 ('moderacao-perfis','perfis-formandos/93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg'),
 ('moderacao-perfis','perfis-formandos/93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000002.jpg');
set local role service_role;
select set_config('qa.midia',public.moderacao_registrar_midia('91000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001','perfis-formandos','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg','avatar')::text,true);
select set_config('qa.rejeitada',public.moderacao_registrar_midia('91000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001','perfis-formandos','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000002.jpg','capa')::text,true);
do $$ begin
 begin
  perform public.moderacao_registrar_midia('91000000-0000-4000-8000-000000000002','93000000-0000-4000-8000-000000000001','perfis-formandos','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg','avatar');
  raise exception 'vinculação indevida';
 exception when raise_exception then assert sqlerrm='MODERACAO_ACESSO_NEGADO'; end;
 begin
  perform public.moderacao_decidir_midia(current_setting('qa.midia')::uuid,true,'91000000-0000-4000-8000-000000000003');
  raise exception 'aprovação sem objeto final';
 exception when raise_exception then assert sqlerrm='MODERACAO_ARQUIVO_INDISPONIVEL'; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000006","aal":"aal1"}',true);
do $$ begin
 assert not public.is_formando_mfa();
 begin perform public.moderacao_minhas_midias('perfis-formandos'); raise exception 'formando sem MFA acessou midias';
 exception when raise_exception then assert sqlerrm='MODERACAO_ACESSO_NEGADO'; end;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
do $$ begin
 assert public.is_formando_mfa();
 assert (select count(*)=2 from public.moderacao_minhas_midias('perfis-formandos'));
 assert (select count(*)=0 from storage.objects where bucket_id='moderacao-perfis');
 begin
  update public.perfis_formandos set bio='P.O.R.R.A' where formando_id='93000000-0000-4000-8000-000000000001';
  raise exception 'bio não bloqueada';
 exception when sqlstate '22023' then assert sqlerrm='MODERACAO_TEXTO_REJEITADO'; end;
 begin
  update public.perfis_formandos set avatar_path='93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg' where formando_id='93000000-0000-4000-8000-000000000001';
  raise exception 'imagem sem aprovação';
 exception when sqlstate '22023' then assert sqlerrm='MODERACAO_MIDIA_NAO_APROVADA'; end;
 assert (select avatar_path like '%000000000000.jpg' from public.perfis_formandos where formando_id='93000000-0000-4000-8000-000000000001');
 begin perform public.moderacao_admin_listar(); raise exception 'fila exposta';
 exception when insufficient_privilege then null; end;
 begin perform public.moderacao_denunciar('93000000-0000-4000-8000-000000000001','ofensa'); raise exception 'autodenúncia';
 exception when raise_exception then assert sqlerrm='MODERACAO_PERFIL_INDISPONIVEL'; end;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000002","aal":"aal2"}',true);
do $$ begin
 assert (select count(*)=0 from public.moderacao_minhas_midias('perfis-formandos'));
 assert public.moderacao_denunciar('93000000-0000-4000-8000-000000000001','imagem');
 assert public.moderacao_denunciar('93000000-0000-4000-8000-000000000001','imagem');
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000004","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000004","aal":"aal1"}',true);
do $$ begin
 assert public.moderacao_denunciar('93000000-0000-4000-8000-000000000003','fraude');
 begin perform public.moderacao_minhas_midias('perfis-formandos'); raise exception 'visitante acessou midias';
 exception when raise_exception then assert sqlerrm='MODERACAO_ACESSO_NEGADO'; end;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000005","aal":"aal1"}',true);
do $$ begin
 assert not public.is_admin_mfa();
 assert (select count(*)=0 from storage.objects where bucket_id='moderacao-perfis');
 begin perform public.moderacao_admin_listar(); raise exception 'admin sem MFA acessou fila';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ declare dados jsonb; id uuid; begin
 assert public.is_admin_mfa();
 assert (select count(*)=2 from storage.objects where bucket_id='moderacao-perfis');
 dados:=public.moderacao_admin_listar();
 assert jsonb_array_length(dados->'midias')=2;
 assert jsonb_array_length(dados->'denuncias')=2;
 assert not (dados::text like '%91000000-0000-4000-8000-000000000002%');
 id:=(dados->'denuncias'->0->>'id')::uuid;
 assert public.moderacao_admin_encerrar(id);
 assert not public.moderacao_admin_encerrar(id);
 assert public.moderacao_admin_termo('expressaoqa',true);
end $$;
reset role;
insert into storage.objects(bucket_id,name) values ('perfis-formandos','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg');
set local role service_role;
do $$ begin
 assert public.moderacao_decidir_midia(current_setting('qa.midia')::uuid,true,'91000000-0000-4000-8000-000000000003');
 assert not public.moderacao_decidir_midia(current_setting('qa.midia')::uuid,false,'91000000-0000-4000-8000-000000000003');
 assert public.moderacao_decidir_midia(current_setting('qa.rejeitada')::uuid,false,'91000000-0000-4000-8000-000000000003');
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
do $$ begin
 assert (select count(*)=1 from storage.objects where bucket_id='perfis-formandos' and name like '%94000000-0000-4000-8000-000000000001.jpg');
 update public.perfis_formandos set avatar_path='93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg',bio='Bio lícita' where formando_id='93000000-0000-4000-8000-000000000001';
 assert (select avatar_path like '%000000000001.jpg' from public.perfis_formandos where formando_id='93000000-0000-4000-8000-000000000001');
 begin
  perform public.salvar_perfil_social(null,null,'Bio lícita','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg',null,'#9b794b',50::smallint,'usuario_porra123');
  raise exception 'username composto não bloqueado';
 exception when sqlstate '22023' then assert sqlerrm='MODERACAO_TEXTO_REJEITADO'; end;
 perform public.salvar_perfil_social(null,null,'Bio lícita','93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000001.jpg',null,'#9b794b',50::smallint,'ana_clara2026');
 begin
  update public.perfis_formandos set capa_path='93000000-0000-4000-8000-000000000001/94000000-0000-4000-8000-000000000002.jpg' where formando_id='93000000-0000-4000-8000-000000000001';
  raise exception 'rejeitada foi aceita';
 exception when sqlstate '22023' then assert sqlerrm='MODERACAO_MIDIA_NAO_APROVADA'; end;
 begin
  update public.perfis_formandos set bio='expressaoqa' where formando_id='93000000-0000-4000-8000-000000000001';
  raise exception 'termo novo ignorado';
 exception when sqlstate '22023' then assert sqlerrm='MODERACAO_TEXTO_REJEITADO'; end;
end $$;
reset role;

-- Verifica o novo grant mínimo, sem acesso a campos privados do admin.
insert into storage.objects(bucket_id,name) values ('moderacao-perfis','perfis-administradores/93000000-0000-4000-8000-000000000003/94000000-0000-4000-8000-000000000003.jpg');
set local role service_role;
select set_config('qa.admin_midia',public.moderacao_registrar_midia('91000000-0000-4000-8000-000000000003','93000000-0000-4000-8000-000000000003','perfis-administradores','93000000-0000-4000-8000-000000000003/94000000-0000-4000-8000-000000000003.jpg','avatar')::text,true);
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000003","role":"authenticated","session_id":"92000000-0000-4000-8000-000000000003","aal":"aal2"}',true);
do $$ begin assert (select count(*)=1 from public.moderacao_minhas_midias('perfis-administradores')); end $$;
reset role;

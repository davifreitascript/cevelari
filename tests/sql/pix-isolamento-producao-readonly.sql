-- Consultas administrativas somente leitura. Simula claims nas sessões existentes;
-- não gera JWT, não expõe identidades, não modifica dados nem substitui autenticação HTTP real.
begin read only;
do $check$
declare f_uid uuid; f_sid uuid; f_id uuid; a_uid uuid; a_sid uuid; allowed uuid[]; actual uuid[];
begin
 select f.auth_user_id,s.id,f.id into strict f_uid,f_sid,f_id from public.formandos f join auth.sessions s on s.user_id=f.auth_user_id where f.arquivado_em is null and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) limit 1;
 select a.user_id,s.id into strict a_uid,a_sid from public.administradores a join auth.sessions s on s.user_id=a.user_id where s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) limit 1;
 select coalesce(array_agg(id),'{}'::uuid[]) into allowed from public.contribuicoes_pix_direto where formando_id=f_id;
 perform set_config('request.jwt.claim.sub',f_uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',f_uid,'session_id',f_sid,'aal','aal2','role','authenticated')::text,true);
 execute 'set local role authenticated';
 if public.is_admin_mfa() then raise exception 'Formando reconhecido como admin'; end if;
 select coalesce(array_agg(t.id),'{}'::uuid[]) into actual from public.listar_meus_pix_diretos(0) t;
 if not actual <@ allowed then raise exception 'Histórico de outro formando exposto'; end if;
 begin perform public.listar_comprovantes_pix_admin(0,'todos'); raise exception 'Formando acessou fila admin'; exception when insufficient_privilege then null; end;
 begin perform public.decidir_comprovante_pix(gen_random_uuid(),true,'TESTE-12345678',null); raise exception 'Formando autorizado a decidir'; exception when insufficient_privilege then null; end;
 begin perform public.notificacoes_comprovantes_pix_admin(); raise exception 'Formando acessou notificações admin'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',f_uid,'session_id',gen_random_uuid(),'aal','aal2','role','authenticated')::text,true);
 begin perform public.listar_meus_pix_diretos(0); raise exception 'Sessão inválida aceita'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',a_uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a_uid,'session_id',a_sid,'aal','aal1','role','authenticated')::text,true);
 begin perform public.listar_comprovantes_pix_admin(0,'todos'); raise exception 'Admin sem AAL2 aceito'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a_uid,'session_id',a_sid,'aal','aal2','role','authenticated')::text,true);
 if not public.is_admin_mfa() or jsonb_typeof(public.listar_comprovantes_pix_admin(0,'todos')) <> 'array' then raise exception 'Admin MFA não consegue consultar'; end if;
 execute 'reset role';
end $check$;
commit;
select 'OK: isolamento SQL, sessões inválidas, MFA, permissões administrativas e histórico próprio (somente leitura)' resultado;
begin read only;
do $check$
declare f_uid uuid; f_sid uuid; a_uid uuid; a_sid uuid; r_id uuid; h text; result jsonb; permitted integer; total integer;
begin
 select f.auth_user_id,s.id into strict f_uid,f_sid from public.formandos f join auth.sessions s on s.user_id=f.auth_user_id where f.arquivado_em is null and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) limit 1;
 select a.user_id,s.id into strict a_uid,a_sid from public.administradores a join auth.sessions s on s.user_id=a.user_id where s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) limit 1;
 select id,recuperacao_hash into strict r_id,h from public.contribuicoes_pix_direto limit 1;
 if public.pix_direto_consultar_interno(r_id,repeat('0',64)) is not null then raise exception 'Token incorreto aceito'; end if;
 result:=public.pix_direto_consultar_interno(r_id,h);
 if result->>'contribuicao_id' is distinct from r_id::text then raise exception 'Recuperação legítima falhou'; end if;
 select count(*) into total from storage.objects where bucket_id='pix-comprovantes';
 execute 'set local role authenticated';
 perform set_config('request.jwt.claim.sub',f_uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',f_uid,'session_id',f_sid,'aal','aal2','role','authenticated')::text,true);
 select count(*) into permitted from storage.objects where bucket_id='pix-comprovantes';
 if permitted<>0 then raise exception 'Formando lê comprovante privado'; end if;
 perform set_config('request.jwt.claim.sub',a_uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a_uid,'session_id',a_sid,'aal','aal1','role','authenticated')::text,true);
 select count(*) into permitted from storage.objects where bucket_id='pix-comprovantes';
 if permitted<>0 then raise exception 'Admin sem MFA lê comprovante'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a_uid,'session_id',a_sid,'aal','aal2','role','authenticated')::text,true);
 select count(*) into permitted from storage.objects where bucket_id='pix-comprovantes';
 if permitted<>total then raise exception 'Admin MFA não lê comprovantes privados'; end if;
 execute 'reset role';
end $check$;
commit;
select 'OK: token incorreto, recuperação legítima e isolamento de comprovantes Storage' resultado;

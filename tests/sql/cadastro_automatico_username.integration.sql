-- Executar somente em transação de teste; nenhuma conta persiste. Requer a migração aplicada.
begin;
do $test$
declare
 u1 uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); u3 uuid:=gen_random_uuid();
 s1 uuid:=gen_random_uuid(); s2 uuid:=gen_random_uuid(); s3 uuid:=gen_random_uuid();
 e1 text:='cv-'||u1||'@example.invalid'; e2 text:='cv-'||u2||'@example.invalid'; e3 text:='cv-'||u3||'@example.invalid';
 f1 uuid; f2 uuid; uname text:='cv_t_'||left(replace(gen_random_uuid()::text,'-',''),16);
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 values(u1,e1,now(),'{"provider":"email"}','{}'),(u2,e2,now(),'{"provider":"email"}','{}'),(u3,e3,null,'{"provider":"email"}','{}');
 insert into auth.sessions(id,user_id) values(s1,u1),(s2,u2),(s3,u3);
 perform set_config('request.jwt.claim.sub',u1::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u1,'session_id',s1,'role','authenticated','aal','aal1')::text,true);
 begin perform public.solicitar_cadastro_formando('Pessoa Teste','Curso Teste','1.5','1.5',false); raise exception 'Aceite ausente permitido'; exception when sqlstate '22023' then if sqlerrm<>'PIX_ACEITE_LEGAL_OBRIGATORIO' then raise; end if; end;
 if public.solicitar_cadastro_formando('Pessoa Teste','Curso Teste','1.5','1.5',true)<>'aprovado' then raise exception 'Cadastro automático falhou';end if;
 select id into f1 from public.formandos where auth_user_id=u1 and not publicado;
 if f1 is null or not exists(select 1 from public.aceites_legais_formandos where formando_id=f1) or not exists(select 1 from public.solicitacoes_cadastro_formando where auth_user_id=u1 and status='aprovado' and decidido_por is null and formando_id=f1) then raise exception 'Registro incompleto';end if;
 if public.solicitar_cadastro_formando('Pessoa Teste','Curso Teste','1.5','1.5',true)<>'aprovado' then raise exception 'Reenvio falhou';end if;
 if public.perfil_username_disponibilidade('celevari',false)<>'invalido' then raise exception 'Nome reservado permitido';end if;
 if public.perfil_username_disponibilidade(uname,false)<>'disponivel' then raise exception 'Nome livre incorreto';end if;
 insert into public.perfis_formandos(formando_id,username) values(f1,uname);
 if public.perfil_username_disponibilidade(uname,false)<>'disponivel' then raise exception 'Nome próprio incorreto';end if;
 insert into public.solicitacoes_cadastro_formando(email,auth_user_id,nome,curso,status,solicitado_em,termos_versao,privacidade_versao,aceite_em)
 values(e2,u2,'Pessoa Teste','Curso Teste','pendente',now(),'1.5','1.5',now());
 perform set_config('request.jwt.claim.sub',u2::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u2,'session_id',s2,'role','authenticated','aal','aal1')::text,true);
 if public.solicitar_cadastro_formando('Pessoa Teste','Curso Teste','1.5','1.5',true)<>'aprovado' then raise exception 'Pendência anterior não concluída';end if;
 select id into f2 from public.formandos where auth_user_id=u2;
 if f2 is null or public.perfil_username_disponibilidade(uname,false)<>'indisponivel' then raise exception 'Nome ocupado incorreto';end if;
 perform set_config('request.jwt.claim.sub',u3::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u3,'session_id',s3,'role','authenticated','aal','aal1')::text,true);
 begin perform public.solicitar_cadastro_formando('Pessoa Teste','Curso Teste','1.5','1.5',true);raise exception 'E-mail não confirmado permitido';exception when insufficient_privilege then if sqlerrm<>'EMAIL_NAO_CONFIRMADO' then raise;end if;end;
 begin perform public.perfil_username_disponibilidade(uname,false);raise exception 'Consulta sem acesso permitida';exception when insufficient_privilege then null;end;
end $test$;
rollback;

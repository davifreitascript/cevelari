-- Teste transacional. Não persistir contas fictícias.
begin;
do $diagnostico$
declare u uuid:=gen_random_uuid(); q uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); r jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(u,'cv-ai-admin-'||u||'@example.invalid',now(),'{"provider":"email"}','{}');
 insert into auth.sessions(id,user_id,aal) values(sid,u,'aal2');
 insert into public.administradores(user_id) values(u);
 if has_function_privilege('authenticated','public.celevari_ia_reservar_teste(uuid,uuid)','execute') then raise exception 'Diagnóstico acessível';end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',sid,'role','authenticated','aal','aal2')::text,true);
 begin perform public.celevari_ia_admin_configurar(true,10,1500000);raise exception 'Ativação sem diagnóstico';exception when sqlstate '22023' then if sqlerrm<>'IA_TESTE_OBRIGATORIO' then raise;end if;end;
 begin perform public.celevari_ia_admin_configurar(false,10,1500001);raise exception 'Orçamento acima do teto';exception when sqlstate '22023' then if sqlerrm<>'IA_CONFIG_INVALIDA' then raise;end if;end;
 r:=public.celevari_ia_reservar_teste(u,q);
 if r->>'erro' is not null or not (r ? 'restantes') then raise exception 'Diagnóstico não reservado';end if;
 perform public.celevari_ia_finalizar(q,null,true,1000,10);
 if (select validado_em from celevari_access_private.ia_config where id) is null then raise exception 'Diagnóstico não registrado';end if;
 if exists(select 1 from public.celevari_ia_turnos where id=q) then raise exception 'Diagnóstico gerou conversa';end if;
 if public.celevari_ia_admin_configurar(true,10,1500000)->>'ativo' is distinct from 'true' then raise exception 'Ativação válida falhou';end if;
 perform public.celevari_ia_admin_configurar(false,10,1500000);
end $diagnostico$;
do $test$
declare u1 uuid:=gen_random_uuid();u2 uuid:=gen_random_uuid();sid uuid:=gen_random_uuid();q1 uuid:=gen_random_uuid();q2 uuid:=gen_random_uuid();q3 uuid:=gen_random_uuid();c1 uuid;c2 uuid;r jsonb;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 (u1,'cv-ai-'||u1||'@example.invalid',now(),'{"provider":"email"}','{}'),
 (u2,'cv-ai-'||u2||'@example.invalid',now(),'{"provider":"email"}','{}');
 insert into auth.sessions(id,user_id) values(sid,u1);
 insert into public.formandos(nome,curso,email,auth_user_id,publicado) values
 ('Pessoa Teste','Curso Teste','cv-ai-'||u1||'@example.invalid',u1,false),
 ('Pessoa Teste','Curso Teste','cv-ai-'||u2||'@example.invalid',u2,false);
 if has_function_privilege('authenticated','public.celevari_ia_reservar(uuid,uuid,uuid,text,text)','execute') then raise exception 'Reserva acessível';end if;
 if has_function_privilege('anon','public.celevari_ia_status()','execute') then raise exception 'Acesso anônimo';end if;
 if public.celevari_ia_reservar(u1,null,q1,'Teste','1')->>'erro'<>'desativada' then raise exception 'IA habilitada por padrão';end if;
 update celevari_access_private.ia_config set ativo=true,limite_diario=2,orcamento_microusd=100000 where id;
 r:=public.celevari_ia_reservar(u1,null,q1,'Teste 1','1');c1:=(r->>'conversa')::uuid;
 if c1 is null then raise exception 'Reserva não criada';end if;
 if public.celevari_ia_reservar(u1,c1,q2,'Teste 2','1')->>'erro'<>'ocupada' then raise exception 'Concorrência não bloqueada';end if;
 if public.celevari_ia_reservar(u2,c1,q2,'Teste 2','1')->>'erro'<>'conversa' then raise exception 'Conversa alheia permitida';end if;
 perform public.celevari_ia_finalizar(q1,'Resposta teste',true,1000,200);
 if (select custo_microusd from celevari_access_private.ia_consumo where id=q1)<>200 then raise exception 'Custo incorreto';end if;
 if public.celevari_ia_reservar(u1,c1,q1,'Teste duplicado','1')->>'erro'<>'duplicada' then raise exception 'Duplicidade permitida';end if;
 r:=public.celevari_ia_reservar(u1,c1,q2,'Teste 2','1');
 if jsonb_array_length(r->'historico')<>1 then raise exception 'Histórico incorreto';end if;
 perform public.celevari_ia_finalizar(q2,null,false,null,null);
 if (select custo_microusd from celevari_access_private.ia_consumo where id=q2)<>2000 then raise exception 'Reserva perdida';end if;
 if public.celevari_ia_reservar(u1,c1,q3,'Teste 3','1')->>'erro'<>'limite_diario' then raise exception 'Limite diário ignorado';end if;
 r:=public.celevari_ia_reservar(u2,null,q3,'Outra conta','1');c2:=(r->>'conversa')::uuid;
 if c2 is null then raise exception 'Reserva segunda conta falhou';end if;
 perform public.celevari_ia_finalizar(q3,'Resposta alheia',true,1000,200);
 insert into celevari_access_private.ia_consumo(id,usuario_id,dia,mes,custo_microusd,finalizado_em) values(gen_random_uuid(),null,(now() at time zone 'America/Bahia')::date,date_trunc('month',now() at time zone 'America/Bahia')::date,99000,now());
 if public.celevari_ia_reservar(u2,c2,gen_random_uuid(),'Orçamento','1')->>'erro' is distinct from 'orcamento' then raise exception 'Orçamento ignorado';end if;
 perform set_config('request.jwt.claim.sub',u1::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u1,'session_id',sid,'role','authenticated','aal','aal1')::text,true);
 perform set_config('cv.ai_teste_conversa',c1::text,true);
 perform set_config('cv.ai_teste_alheia',c2::text,true);
end $test$;
set local role authenticated;
do $test$
begin
 if (select count(*) from public.celevari_ia_conversas)<>1 then raise exception 'RLS não isola conversa';end if;
 if exists(select 1 from public.celevari_ia_turnos where conversa_id=current_setting('cv.ai_teste_alheia')::uuid) then raise exception 'RLS não isola turnos';end if;
 if public.celevari_ia_status()->>'restantes'<>'0' then raise exception 'Limite status incorreto';end if;
 begin perform public.celevari_ia_admin_status();raise exception 'Admin indevido';exception when insufficient_privilege then null;end;
 delete from public.celevari_ia_conversas where id=current_setting('cv.ai_teste_alheia')::uuid;
 if found then raise exception 'Exclusão alheia permitida';end if;
 delete from public.celevari_ia_conversas where id=current_setting('cv.ai_teste_conversa')::uuid;
 if not found then raise exception 'Exclusão própria não permitida';end if;
end $test$;
reset role;
rollback;

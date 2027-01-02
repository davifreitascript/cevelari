-- Celevari AI 1.0: sem execução de ações; histórico privado e orçamento em microdólares.
create table celevari_access_private.ia_config (
  id boolean primary key default true check(id),
  ativo boolean not null default false,
  validado_em timestamptz,
  limite_diario smallint not null default 10 check(limite_diario between 1 and 10),
  orcamento_microusd integer not null default 1500000 check(orcamento_microusd between 100000 and 1500000)
);
insert into celevari_access_private.ia_config(id) values(true);

create table public.celevari_ia_conversas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check(char_length(titulo) between 1 and 80),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index ia_conversas_usuario_data on public.celevari_ia_conversas(usuario_id,atualizado_em desc);
create table public.celevari_ia_turnos (
  id uuid primary key,
  conversa_id uuid not null references public.celevari_ia_conversas(id) on delete cascade,
  pergunta text not null check(char_length(pergunta) between 1 and 1200),
  resposta text check(char_length(resposta)<=12000),
  estado text not null default 'pendente' check(estado in ('pendente','concluido','erro')),
  consentimento_versao text not null check(consentimento_versao='1'),
  criado_em timestamptz not null default now()
);
create index ia_turnos_conversa_data on public.celevari_ia_turnos(conversa_id,criado_em,id);
-- A contabilidade não contém mensagens e não é apagada ao excluir uma conversa.
create table celevari_access_private.ia_consumo (
  id uuid primary key,
  usuario_id uuid references auth.users(id) on delete set null,
  dia date not null,
  mes date not null,
  custo_microusd integer not null check(custo_microusd>=0),
  teste boolean not null default false,
  criado_em timestamptz not null default now(),
  finalizado_em timestamptz
);
create index ia_consumo_mes on celevari_access_private.ia_consumo(mes);
create index ia_consumo_usuario_dia on celevari_access_private.ia_consumo(usuario_id,dia);

alter table celevari_access_private.ia_config enable row level security;
alter table celevari_access_private.ia_consumo enable row level security;
alter table public.celevari_ia_conversas enable row level security;
alter table public.celevari_ia_turnos enable row level security;
revoke all on celevari_access_private.ia_config,celevari_access_private.ia_consumo,public.celevari_ia_conversas,public.celevari_ia_turnos from public,anon,authenticated;
grant select,delete on public.celevari_ia_conversas to authenticated;
grant select on public.celevari_ia_turnos to authenticated;

create function celevari_access_private.ia_acesso()
returns boolean language sql stable security definer set search_path=''
as $$
 select auth.uid() is not null and coalesce(celevari_access_private.acesso_site(),false)
 and (
 auth.jwt()->>'aal'='aal2' or (
 not public.is_admin() and not celevari_access_private.moderador_ativo(auth.uid())
 and not exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified')
 )
 )
$$;
revoke all on function celevari_access_private.ia_acesso() from public,anon,authenticated;
grant execute on function celevari_access_private.ia_acesso() to authenticated;
create policy ia_proprias_conversas on public.celevari_ia_conversas for select to authenticated
 using(usuario_id=(select auth.uid()) and (select celevari_access_private.ia_acesso()));
create policy ia_excluir_proprias_conversas on public.celevari_ia_conversas for delete to authenticated
 using(usuario_id=(select auth.uid()) and (select celevari_access_private.ia_acesso()));
create policy ia_proprios_turnos on public.celevari_ia_turnos for select to authenticated
 using((select celevari_access_private.ia_acesso()) and exists(select 1 from public.celevari_ia_conversas c where c.id=conversa_id and c.usuario_id=(select auth.uid())));

create function celevari_access_private.ia_status()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare c celevari_access_private.ia_config%rowtype; v_dia date:=(now() at time zone 'America/Bahia')::date; v_consumo integer;
begin
 if not coalesce(celevari_access_private.ia_acesso(),false) then raise exception 'IA_ACESSO_NEGADO' using errcode='42501'; end if;
 select * into c from celevari_access_private.ia_config where id;
 select count(*)::integer into v_consumo from celevari_access_private.ia_consumo where usuario_id=auth.uid() and dia=v_dia;
 return jsonb_build_object('ativo',c.ativo,'restantes',greatest(c.limite_diario-v_consumo,0),
 'tem_historico',exists(select 1 from public.celevari_ia_conversas where usuario_id=auth.uid()),
 'categoria',case when public.is_admin() then 'admin' when celevari_access_private.moderador_ativo(auth.uid()) then 'moderador' when public.meu_formando_id() is not null then 'formando' else 'visitante' end);
end
$$;
create function public.celevari_ia_status()
returns jsonb language sql stable security invoker set search_path=''
as $$ select celevari_access_private.ia_status() $$;

create function celevari_access_private.ia_admin_status()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare c celevari_access_private.ia_config%rowtype; v_mes date:=date_trunc('month',now() at time zone 'America/Bahia')::date; v_custo bigint; v_total bigint;
begin
 if not coalesce(public.is_admin_mfa(),false) or not coalesce(celevari_access_private.ia_acesso(),false) then raise exception 'IA_ACESSO_NEGADO' using errcode='42501';end if;
 select * into c from celevari_access_private.ia_config where id;
 select coalesce(sum(custo_microusd),0),count(*) into v_custo,v_total from celevari_access_private.ia_consumo where mes=v_mes;
 return jsonb_build_object('ativo',c.ativo,'validado_em',c.validado_em,'limite_diario',c.limite_diario,'orcamento_microusd',c.orcamento_microusd,'consumo_microusd',v_custo,'perguntas',v_total);
end
$$;
create function public.celevari_ia_admin_status()
returns jsonb language sql stable security invoker set search_path=''
as $$ select celevari_access_private.ia_admin_status() $$;
create function celevari_access_private.ia_admin_configurar(p_ativo boolean,p_limite integer,p_orcamento integer)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
 if not coalesce(public.is_admin_mfa(),false) or not coalesce(celevari_access_private.ia_acesso(),false) then raise exception 'IA_ACESSO_NEGADO' using errcode='42501';end if;
 if p_ativo is null or p_limite is null or p_limite not between 1 and 10 or p_orcamento is null or p_orcamento not between 100000 and 1500000 then raise exception 'IA_CONFIG_INVALIDA' using errcode='22023';end if;
 if p_ativo and not exists(select 1 from celevari_access_private.ia_config where id and validado_em is not null) then raise exception 'IA_TESTE_OBRIGATORIO' using errcode='22023';end if;
 update celevari_access_private.ia_config set ativo=p_ativo,limite_diario=p_limite,orcamento_microusd=p_orcamento where id;
 return celevari_access_private.ia_admin_status();
end
$$;
create function public.celevari_ia_admin_configurar(p_ativo boolean,p_limite integer,p_orcamento integer)
returns jsonb language sql security invoker set search_path=''
as $$ select celevari_access_private.ia_admin_configurar(p_ativo,p_limite,p_orcamento) $$;

-- Somente a Edge Function autenticada pode reservar. O orçamento é bloqueado atomicamente.
create function celevari_access_private.ia_reservar(p_usuario uuid,p_conversa uuid,p_id uuid,p_pergunta text,p_consentimento text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare c celevari_access_private.ia_config%rowtype; v_conversa uuid; v_dia date:=(now() at time zone 'America/Bahia')::date; v_mes date:=date_trunc('month',now() at time zone 'America/Bahia')::date; v_historico jsonb; v_contagem integer; v_reserva constant integer:=2000;
begin
 if p_usuario is null or p_id is null or p_consentimento is distinct from '1' or p_pergunta is null or char_length(btrim(p_pergunta)) not between 1 and 1200 then raise exception 'IA_DADOS_INVALIDOS' using errcode='22023';end if;
 if not exists(select 1 from auth.users u where u.id=p_usuario and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false)) then raise exception 'IA_ACESSO_NEGADO' using errcode='42501';end if;
 select * into c from celevari_access_private.ia_config where id for update;
 if not coalesce(c.ativo,false) then return jsonb_build_object('erro','desativada');end if;
 if exists(select 1 from celevari_access_private.ia_consumo where id=p_id) then return jsonb_build_object('erro','duplicada');end if;
 if exists(select 1 from celevari_access_private.ia_consumo where usuario_id=p_usuario and finalizado_em is null and criado_em>now()-interval '90 seconds') then return jsonb_build_object('erro','ocupada');end if;
 select count(*)::integer into v_contagem from celevari_access_private.ia_consumo where usuario_id=p_usuario and dia=v_dia;
 if v_contagem>=c.limite_diario then return jsonb_build_object('erro','limite_diario');end if;
 if (select coalesce(sum(custo_microusd),0) from celevari_access_private.ia_consumo where mes=v_mes)+v_reserva>c.orcamento_microusd then return jsonb_build_object('erro','orcamento');end if;
 if p_conversa is null then
   if (select count(*) from public.celevari_ia_conversas where usuario_id=p_usuario)>=100 then return jsonb_build_object('erro','limite_historico');end if;
   insert into public.celevari_ia_conversas(usuario_id,titulo) values(p_usuario,left(btrim(p_pergunta),80)) returning id into v_conversa;
 else
   select id into v_conversa from public.celevari_ia_conversas where id=p_conversa and usuario_id=p_usuario for update;
   if not found then return jsonb_build_object('erro','conversa');end if;
   if (select count(*) from public.celevari_ia_turnos where conversa_id=v_conversa)>=100 then return jsonb_build_object('erro','limite_conversa');end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('pergunta',t.pergunta,'resposta',t.resposta) order by t.criado_em,t.id),'[]'::jsonb) into v_historico from
 (select id,pergunta,resposta,criado_em from public.celevari_ia_turnos where conversa_id=v_conversa and estado='concluido' order by criado_em desc,id desc limit 5) t;
 insert into celevari_access_private.ia_consumo(id,usuario_id,dia,mes,custo_microusd) values(p_id,p_usuario,v_dia,v_mes,v_reserva);
 insert into public.celevari_ia_turnos(id,conversa_id,pergunta,consentimento_versao) values(p_id,v_conversa,btrim(p_pergunta),p_consentimento);
 update public.celevari_ia_conversas set atualizado_em=now() where id=v_conversa;
 return jsonb_build_object('conversa',v_conversa,'historico',v_historico,'restantes',greatest(c.limite_diario-v_contagem-1,0));
end
$$;
create function public.celevari_ia_reservar(p_usuario uuid,p_conversa uuid,p_id uuid,p_pergunta text,p_consentimento text)
returns jsonb language sql security invoker set search_path=''
as $$ select celevari_access_private.ia_reservar(p_usuario,p_conversa,p_id,p_pergunta,p_consentimento) $$;

-- Diagnóstico fixo, exclusivo de administrador autenticado com MFA na Edge Function.
-- Conta no mesmo orçamento, sem inserir mensagens ou histórico de usuário.
create function celevari_access_private.ia_reservar_teste(p_usuario uuid,p_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare c celevari_access_private.ia_config%rowtype; v_dia date:=(now() at time zone 'America/Bahia')::date; v_mes date:=date_trunc('month',now() at time zone 'America/Bahia')::date; v_contagem integer; v_reserva constant integer:=2000;
begin
 if p_usuario is null or p_id is null or not exists(select 1 from public.administradores a join auth.users u on u.id=a.user_id where a.user_id=p_usuario and u.email_confirmed_at is not null and u.deleted_at is null) then raise exception 'IA_ACESSO_NEGADO' using errcode='42501';end if;
 select * into c from celevari_access_private.ia_config where id for update;
 if exists(select 1 from celevari_access_private.ia_consumo where id=p_id) then return jsonb_build_object('erro','duplicada');end if;
 if exists(select 1 from celevari_access_private.ia_consumo where usuario_id=p_usuario and finalizado_em is null and criado_em>now()-interval '90 seconds') then return jsonb_build_object('erro','ocupada');end if;
 select count(*)::integer into v_contagem from celevari_access_private.ia_consumo where usuario_id=p_usuario and dia=v_dia;
 if v_contagem>=c.limite_diario then return jsonb_build_object('erro','limite_diario');end if;
 if (select coalesce(sum(custo_microusd),0) from celevari_access_private.ia_consumo where mes=v_mes)+v_reserva>c.orcamento_microusd then return jsonb_build_object('erro','orcamento');end if;
 insert into celevari_access_private.ia_consumo(id,usuario_id,dia,mes,custo_microusd,teste) values(p_id,p_usuario,v_dia,v_mes,v_reserva,true);
 return jsonb_build_object('restantes',greatest(c.limite_diario-v_contagem-1,0));
end
$$;
create function public.celevari_ia_reservar_teste(p_usuario uuid,p_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select celevari_access_private.ia_reservar_teste(p_usuario,p_id) $$;

create function celevari_access_private.ia_finalizar(p_id uuid,p_resposta text,p_concluido boolean,p_entrada integer,p_saida integer)
returns void language plpgsql security definer set search_path=''
as $$
declare v_custo integer; v_teste boolean;
begin
 if p_concluido is null then raise exception 'IA_DADOS_INVALIDOS' using errcode='22023';end if;
 -- Conserva a reserva se não houver métricas válidas, inclusive em erros e desconexões.
 if p_entrada between 0 and 100000 and p_saida between 0 and 5000 then v_custo:=ceil((p_entrada+5.0*p_saida)/10.0)::integer;end if;
 update celevari_access_private.ia_consumo set custo_microusd=coalesce(v_custo,custo_microusd),finalizado_em=now() where id=p_id and finalizado_em is null returning teste into v_teste;
 if not found then return;end if;
 if v_teste and p_concluido and v_custo is not null then update celevari_access_private.ia_config set validado_em=now() where id;end if;
 update public.celevari_ia_turnos set resposta=case when p_concluido then left(p_resposta,12000) else null end,estado=case when p_concluido then 'concluido' else 'erro' end where id=p_id;
end
$$;
create function public.celevari_ia_finalizar(p_id uuid,p_resposta text,p_concluido boolean,p_entrada integer,p_saida integer)
returns void language sql security invoker set search_path=''
as $$ select celevari_access_private.ia_finalizar(p_id,p_resposta,p_concluido,p_entrada,p_saida) $$;

revoke all on function celevari_access_private.ia_status(),public.celevari_ia_status(),celevari_access_private.ia_admin_status(),public.celevari_ia_admin_status(),celevari_access_private.ia_admin_configurar(boolean,integer,integer),public.celevari_ia_admin_configurar(boolean,integer,integer) from public,anon,authenticated;
grant execute on function celevari_access_private.ia_status(),public.celevari_ia_status(),celevari_access_private.ia_admin_status(),public.celevari_ia_admin_status(),celevari_access_private.ia_admin_configurar(boolean,integer,integer),public.celevari_ia_admin_configurar(boolean,integer,integer) to authenticated;
revoke all on function celevari_access_private.ia_reservar(uuid,uuid,uuid,text,text),public.celevari_ia_reservar(uuid,uuid,uuid,text,text),celevari_access_private.ia_finalizar(uuid,text,boolean,integer,integer),public.celevari_ia_finalizar(uuid,text,boolean,integer,integer) from public,anon,authenticated;
grant usage on schema celevari_access_private to service_role;
grant execute on function celevari_access_private.ia_reservar(uuid,uuid,uuid,text,text),public.celevari_ia_reservar(uuid,uuid,uuid,text,text),celevari_access_private.ia_finalizar(uuid,text,boolean,integer,integer),public.celevari_ia_finalizar(uuid,text,boolean,integer,integer) to service_role;
revoke all on function celevari_access_private.ia_reservar_teste(uuid,uuid),public.celevari_ia_reservar_teste(uuid,uuid) from public,anon,authenticated;
grant execute on function celevari_access_private.ia_reservar_teste(uuid,uuid),public.celevari_ia_reservar_teste(uuid,uuid) to service_role;
notify pgrst,'reload schema';

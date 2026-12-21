-- Histórico operacional, sem guardar corpo de mensagem nem endereços.
create table public.notificacoes_formandos (
  id uuid primary key,
  criado_por uuid not null,
  assunto text not null check (char_length(assunto) between 1 and 120),
  destinatarios uuid[] not null check (cardinality(destinatarios) between 1 and 20),
  quantidade integer generated always as (cardinality(destinatarios)) stored,
  estado text not null default 'processando' check (estado in ('processando','aceito','rejeitado','indeterminado')),
  provedor_ids text[] not null default '{}',
  criado_em timestamptz not null default now()
);
alter table public.notificacoes_formandos enable row level security;
revoke all on public.notificacoes_formandos from public, anon, authenticated;
grant select, insert, update on public.notificacoes_formandos to service_role;
create index notificacoes_formandos_criado_em_idx on public.notificacoes_formandos (criado_em);

-- Necessita acessar auth.users e auth.sessions sem conceder SELECT sobre essas tabelas.
-- Esta RPC restrita confere o administrador e a sessão AAL2 a cada chamada.
create function public.listar_destinatarios_notificacao(p_ids uuid[] default null, p_offset integer default 0)
returns table(id uuid, nome text, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or (select auth.jwt()->>'aal') is distinct from 'aal2'
     or not (select public.is_admin())
     or not exists (
       select 1 from auth.sessions s
       where s.id::text = (select auth.jwt()->>'session_id')
         and s.user_id = (select auth.uid())
         and s.aal::text = 'aal2'
         and (s.not_after is null or s.not_after > now())
     )
  then
    raise exception 'Acesso não autorizado.' using errcode = '42501';
  end if;
  return query
    select f.id, f.nome, lower(trim(u.email))
    from public.formandos f
    join auth.users u on u.id = f.auth_user_id
    where f.arquivado_em is null
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and u.email is not null and length(trim(u.email)) > 0
      and lower(trim(f.email)) = lower(trim(u.email))
      and not exists (select 1 from public.administradores a where a.user_id = u.id)
      and (p_ids is null or f.id = any(p_ids))
    order by f.nome, f.id
    limit 500 offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke all on function public.listar_destinatarios_notificacao(uuid[], integer) from public, anon, authenticated, service_role;
grant execute on function public.listar_destinatarios_notificacao(uuid[], integer) to authenticated;

-- Reserva atômica: serializa as tentativas e impede repetição da mesma requisição.
-- A RPC não é acessível pelo navegador, apenas pela Edge Function.
create function public.reservar_notificacao_formandos(p_id uuid, p_admin uuid, p_assunto text, p_ids uuid[])
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  usados integer;
begin
  if not exists (select 1 from public.administradores where user_id=p_admin) then
    raise exception 'Acesso não autorizado.' using errcode = '42501';
  end if;
  if p_id is null or p_assunto is null or char_length(p_assunto) not between 1 and 120
     or p_ids is null or cardinality(p_ids) not between 1 and 20
     or (select count(distinct x) from unnest(p_ids) as x) <> cardinality(p_ids) then
    raise exception 'Dados inválidos.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(739604213);
  if exists (select 1 from public.notificacoes_formandos where id=p_id) then return 'existente'; end if;
  select coalesce(sum(quantidade),0)::integer into usados
    from public.notificacoes_formandos where criado_em > now() - interval '24 hours';
  if usados + cardinality(p_ids) > 50 then return 'limite'; end if;
  insert into public.notificacoes_formandos(id, criado_por, assunto, destinatarios)
    values (p_id, p_admin, p_assunto, p_ids);
  return 'reservado';
end;
$$;
revoke all on function public.reservar_notificacao_formandos(uuid,uuid,text,uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.reservar_notificacao_formandos(uuid,uuid,text,uuid[]) to service_role;

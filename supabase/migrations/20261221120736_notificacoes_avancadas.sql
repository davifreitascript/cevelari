create table public.modelos_notificacao_formandos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check(char_length(nome) between 1 and 80),
  assunto text not null check(char_length(assunto) between 1 and 120),
  mensagem text not null check(char_length(mensagem) between 1 and 3000),
  atualizado_em timestamptz not null default now()
);
create table public.agendamentos_notificacao_formandos (
  id uuid primary key, criado_por uuid not null,
  assunto text not null check(char_length(assunto) between 1 and 120),
  mensagem text check(char_length(mensagem) between 1 and 3000),
  destinatarios uuid[] not null check(cardinality(destinatarios) between 1 and 20),
  quantidade integer generated always as (cardinality(destinatarios)) stored,
  enviar_em timestamptz not null,
  estado text not null default 'agendado' check(estado in ('agendado','processando','aceito','rejeitado','indeterminado','cancelado','limite','expirado','inelegivel')),
  iniciado_em timestamptz, criado_em timestamptz not null default now()
);
create index agendamentos_notificacao_pendentes on public.agendamentos_notificacao_formandos(enviar_em) where estado='agendado';
create table public.entregas_notificacao_formandos (
  provedor_id text primary key,
  estado text not null check(estado in ('enviado','entregue','atrasado','recusado','falhou','reclamacao')),
  ocorrido_em timestamptz not null
);
alter table public.modelos_notificacao_formandos enable row level security;
alter table public.agendamentos_notificacao_formandos enable row level security;
alter table public.entregas_notificacao_formandos enable row level security;
revoke all on public.modelos_notificacao_formandos,public.agendamentos_notificacao_formandos,public.entregas_notificacao_formandos from public,anon,authenticated;
grant select,insert,update,delete on public.modelos_notificacao_formandos to service_role;
grant select,insert,update on public.agendamentos_notificacao_formandos to service_role;
grant select,insert,update on public.entregas_notificacao_formandos to service_role;

-- Only the server can claim jobs; no manual retry after an uncertain provider result.
create function public.reivindicar_agendamento_formandos()
returns setof public.agendamentos_notificacao_formandos
language plpgsql security invoker set search_path='' as $$
begin
  update public.agendamentos_notificacao_formandos set estado='indeterminado',mensagem=null
    where estado='processando' and iniciado_em < now()-interval '5 minutes';
  update public.agendamentos_notificacao_formandos set estado='expirado',mensagem=null
    where estado='agendado' and enviar_em < now()-interval '15 minutes';
  return query
  update public.agendamentos_notificacao_formandos a set estado='processando',iniciado_em=now()
  where a.id=(select b.id from public.agendamentos_notificacao_formandos b
             where b.estado='agendado' and b.enviar_em<=now()
             order by b.enviar_em,b.id for update skip locked limit 1)
  returning a.*;
end; $$;
revoke all on function public.reivindicar_agendamento_formandos() from public,anon,authenticated;
grant execute on function public.reivindicar_agendamento_formandos() to service_role;

-- Auth data lookup: only for a claimed job, with current admin and recipient eligibility.
create function public.destinatarios_agendamento_formandos(p_id uuid)
returns table(id uuid,nome text,email text)
language sql stable security definer set search_path='' as $$
  select f.id,f.nome,lower(trim(u.email))
  from public.agendamentos_notificacao_formandos j
  join public.administradores a on a.user_id=j.criado_por
  join auth.users au on au.id=a.user_id and au.deleted_at is null and (au.banned_until is null or au.banned_until<=now())
  join public.formandos f on f.id=any(j.destinatarios)
  join auth.users u on u.id=f.auth_user_id
  where j.id=p_id and j.estado='processando' and j.iniciado_em>now()-interval '5 minutes'
    and f.arquivado_em is null and u.email_confirmed_at is not null and u.deleted_at is null
    and (u.banned_until is null or u.banned_until<=now()) and u.email is not null
    and length(trim(u.email))>0 and lower(trim(f.email))=lower(trim(u.email))
    and not exists(select 1 from public.administradores ad where ad.user_id=u.id)
  order by f.nome,f.id;
$$;
revoke all on function public.destinatarios_agendamento_formandos(uuid) from public,anon,authenticated;
grant execute on function public.destinatarios_agendamento_formandos(uuid) to service_role;

-- The original history's provider IDs remain the source of truth. Ignore unrelated mail.
-- Positive delivery is never overwritten by an older event or a transient status.
create function public.registrar_entrega_formandos(p_id text,p_estado text,p_ocorrido timestamptz)
returns text language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.notificacoes_formandos where provedor_ids @> array[p_id]) then
    if exists(select 1 from public.notificacoes_formandos where estado='processando' and criado_em>now()-interval '2 minutes') then return 'aguardar'; end if;
    return 'ignorado';
  end if;
  insert into public.entregas_notificacao_formandos(provedor_id,estado,ocorrido_em)
  values(p_id,p_estado,p_ocorrido)
  on conflict(provedor_id) do update set estado=excluded.estado,ocorrido_em=excluded.ocorrido_em
    where excluded.ocorrido_em>entregas_notificacao_formandos.ocorrido_em
      and (entregas_notificacao_formandos.estado not in ('entregue','recusado','falhou','reclamacao')
           or excluded.estado in ('entregue','recusado','falhou','reclamacao'))
      and (entregas_notificacao_formandos.estado <> 'reclamacao' or excluded.estado='reclamacao');
  return 'registrado';
end; $$;
revoke all on function public.registrar_entrega_formandos(text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.registrar_entrega_formandos(text,text,timestamptz) to service_role;
create index notificacoes_provedor_ids_idx on public.notificacoes_formandos using gin(provedor_ids);

-- Existing Vault secret, never exposed in migrations or browser. Only invoke when work exists.
select cron.schedule('processar-agendamentos-formandos','* * * * *',$cron$
  select net.http_post(
    url := regexp_replace((select decrypted_secret from vault.decrypted_secrets where name='notificacoes_url'),'/[^/]+$','/processar-agendamentos-formandos'),
    headers := jsonb_build_object('Content-Type','application/json','x-notificacoes-secret',(select decrypted_secret from vault.decrypted_secrets where name='notificacoes_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 30000
  )
  where exists(select 1 from public.agendamentos_notificacao_formandos where (estado='agendado' and enviar_em<=now()) or estado='processando');
$cron$);

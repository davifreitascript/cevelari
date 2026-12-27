create table celevari_private.campanhas_manutencao (
 id uuid primary key default gen_random_uuid(), criado_por uuid not null, criado_em timestamptz not null default clock_timestamp()
);
create table celevari_private.fila_manutencao (
 id uuid primary key default gen_random_uuid(), campanha_id uuid not null references celevari_private.campanhas_manutencao(id),
 formando_id uuid not null, email text not null, mensagem text not null, previsao_fim timestamptz not null,
 estado text not null default 'pendente' check (estado in ('pendente','processando','aceito','rejeitado','indeterminado','inelegivel')),
 iniciado_em timestamptz, criado_em timestamptz not null default now(), provedor_id text,
 tentativa_id uuid not null default gen_random_uuid(), tentativas integer not null default 1 check(tentativas between 1 and 3), unique(campanha_id,formando_id)
);
create index fila_manutencao_pendente on celevari_private.fila_manutencao(criado_em,id) where estado='pendente';
alter table celevari_private.campanhas_manutencao enable row level security;
alter table celevari_private.fila_manutencao enable row level security;
revoke all on celevari_private.campanhas_manutencao,celevari_private.fila_manutencao from public,anon,authenticated,service_role;

create function celevari_private.enfileirar_manutencao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_campanha uuid; v_ativos integer; v_validos integer; v_distintos integer; v_formandos uuid[]; v_emails text[];
begin
 if new.ativo and not old.ativo then
   if public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
   select count(*), count(*) filter(where u.email_confirmed_at is not null and u.deleted_at is null
       and (u.banned_until is null or u.banned_until<=now()) and lower(trim(f.email))=lower(trim(u.email))
       and trim(u.email) ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$'),
     count(distinct lower(trim(u.email))) filter(where u.email_confirmed_at is not null and u.deleted_at is null
       and (u.banned_until is null or u.banned_until<=now()) and lower(trim(f.email))=lower(trim(u.email))
       and trim(u.email) ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$'),
     array_agg(f.id order by f.id), array_agg(lower(trim(u.email)) order by f.id)
   into v_ativos,v_validos,v_distintos,v_formandos,v_emails
   from public.formandos f left join auth.users u on u.id=f.auth_user_id
   where f.arquivado_em is null and not exists(select 1 from public.administradores a where a.user_id=f.auth_user_id);
   if v_ativos<>v_validos or v_validos<>v_distintos then raise exception 'MANUTENCAO_EMAIL_INVALIDO' using errcode='P0001'; end if;
   if v_validos>10000 then raise exception 'MANUTENCAO_LIMITE_DESTINATARIOS' using errcode='P0001'; end if;
   insert into celevari_private.campanhas_manutencao(criado_por) values(auth.uid()) returning id into v_campanha;
   insert into celevari_private.fila_manutencao(campanha_id,formando_id,email,mensagem,previsao_fim)
   select v_campanha,x.id,x.email,new.mensagem,new.previsao_fim
   from unnest(v_formandos,v_emails) as x(id,email);
 end if;
 return new;
end $$;
revoke all on function celevari_private.enfileirar_manutencao() from public,anon,authenticated,service_role;
create trigger enfileirar_manutencao after update on public.aviso_manutencao_site for each row execute function celevari_private.enfileirar_manutencao();

create function public.reivindicar_email_manutencao()
returns table(id uuid,tentativa_id uuid,email text,mensagem text,previsao_fim timestamptz)
language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_tentativa uuid; v_formando uuid; v_admin uuid; v_reserva text;
begin
 with atrasados as (
   update celevari_private.fila_manutencao q set estado='indeterminado'
   where q.estado='processando' and q.iniciado_em < now()-interval '5 minutes'
   returning q.tentativa_id
 )
 update public.notificacoes_formandos n set estado='indeterminado'
 from atrasados a where n.id=a.tentativa_id and n.estado='processando';
 update celevari_private.fila_manutencao q set estado='inelegivel'
 where q.estado='pendente' and not exists (
   select 1 from public.formandos f join auth.users u on u.id=f.auth_user_id
   where f.id=q.formando_id and f.arquivado_em is null and u.email_confirmed_at is not null
     and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
     and lower(trim(f.email))=q.email and lower(trim(u.email))=q.email
     and not exists(select 1 from public.administradores a where a.user_id=u.id)
 );
 select q.id,q.tentativa_id,q.formando_id,c.criado_por into v_id,v_tentativa,v_formando,v_admin
 from celevari_private.fila_manutencao q join celevari_private.campanhas_manutencao c on c.id=q.campanha_id
 where q.estado='pendente' order by q.criado_em,q.id for update of q skip locked limit 1;
 if not found then return; end if;
 v_reserva:=public.reservar_notificacao_formandos(v_tentativa,v_admin,'Manutenção na Celevari',array[v_formando]);
 if v_reserva='limite' then return; end if;
 if v_reserva<>'reservado' then raise exception 'MANUTENCAO_RESERVA_INDISPONIVEL'; end if;
 return query update celevari_private.fila_manutencao q set estado='processando',iniciado_em=now()
 where q.id=v_id and q.estado='pendente' returning q.id,q.tentativa_id,q.email,q.mensagem,q.previsao_fim;
end $$;
revoke all on function public.reivindicar_email_manutencao() from public,anon,authenticated,service_role;
grant execute on function public.reivindicar_email_manutencao() to service_role;

create function public.finalizar_email_manutencao(p_id uuid,p_estado text,p_provedor_id text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_tentativa uuid;
begin
 if p_estado is null or p_estado not in ('aceito','rejeitado','indeterminado') or (p_estado='aceito' and coalesce(length(p_provedor_id),0)=0) then raise exception 'DADOS_INVALIDOS'; end if;
 select tentativa_id into v_tentativa from celevari_private.fila_manutencao where id=p_id and estado='processando' for update;
 if not found then return false; end if;
 update public.notificacoes_formandos set estado=p_estado,provedor_ids=case when p_estado='aceito' then array[p_provedor_id] else '{}'::text[] end
 where id=v_tentativa and estado='processando';
 if not found then raise exception 'MANUTENCAO_HISTORICO_INDISPONIVEL'; end if;
 update celevari_private.fila_manutencao set estado=p_estado,provedor_id=p_provedor_id where id=p_id and estado='processando';
 return found;
end $$;
revoke all on function public.finalizar_email_manutencao(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.finalizar_email_manutencao(uuid,text,text) to service_role;

create function public.resumo_emails_manutencao() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_id uuid; v_criado timestamptz;
begin
 if public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
 select id,criado_em into v_id,v_criado from celevari_private.campanhas_manutencao order by criado_em desc,id desc limit 1;
 if v_id is null then return null; end if;
 return (select jsonb_build_object('id',v_id,'criado_em',v_criado,'ultima_atividade',coalesce(max(iniciado_em),v_criado),'pendentes',count(*) filter(where estado='pendente'), 'processando',count(*) filter(where estado='processando'), 'aceitos',count(*) filter(where estado='aceito'), 'rejeitados',count(*) filter(where estado='rejeitado'), 'indeterminados',count(*) filter(where estado='indeterminado'), 'inelegiveis',count(*) filter(where estado='inelegivel')) from celevari_private.fila_manutencao where campanha_id=v_id);
end $$;
revoke all on function public.resumo_emails_manutencao() from public,anon,authenticated,service_role;
grant execute on function public.resumo_emails_manutencao() to authenticated;

-- Só a rejeição definitiva pode ser reenfileirada; resultado incerto não pode ser repetido.
create function public.reagendar_emails_manutencao() returns integer
language plpgsql security definer set search_path='' as $$
declare v_id uuid; n integer;
begin
 if public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
 select id into v_id from celevari_private.campanhas_manutencao order by criado_em desc,id desc limit 1;
 update celevari_private.fila_manutencao set estado='pendente',tentativa_id=gen_random_uuid(),tentativas=tentativas+1,iniciado_em=null,provedor_id=null
 where campanha_id=v_id and estado='rejeitado' and tentativas<3;
 get diagnostics n = row_count;
 return n;
end $$;
revoke all on function public.reagendar_emails_manutencao() from public,anon,authenticated,service_role;
grant execute on function public.reagendar_emails_manutencao() to authenticated;

select cron.schedule('processar-emails-manutencao','* * * * *',$cron$
 select net.http_post(
  url:=regexp_replace((select decrypted_secret from vault.decrypted_secrets where name='notificacoes_url'),'/[^/]+$','/processar-manutencao'),
  headers:=jsonb_build_object('Content-Type','application/json','x-notificacoes-secret',(select decrypted_secret from vault.decrypted_secrets where name='notificacoes_secret')),
  body:='{}'::jsonb,timeout_milliseconds:=30000)
 where exists(select 1 from celevari_private.fila_manutencao where estado in ('pendente','processando'));
$cron$);
notify pgrst, 'reload schema';

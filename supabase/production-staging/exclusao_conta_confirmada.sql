-- Código de exclusão dedicado, independente de login/reset, exclusivo da Edge Function.
create table celevari_access_private.exclusoes_conta (
 usuario_id uuid primary key references auth.users(id) on delete cascade,
 sessao_id uuid not null, pedido_id uuid not null unique,
 codigo_hash text check(codigo_hash is null or codigo_hash ~ '^[a-f0-9]{64}$'),
 solicitado_em timestamptz not null, expira_em timestamptz not null,
 janela_em timestamptz not null, envios int not null check(envios between 1 and 3),
 tentativas int not null default 0 check(tentativas between 0 and 5),
 estado text not null check(estado in ('pendente','confirmado','concluido')),
 concluido_em timestamptz
);
alter table celevari_access_private.exclusoes_conta enable row level security;
revoke all on celevari_access_private.exclusoes_conta from public,anon,authenticated,service_role;

-- O chamador é exclusivamente o backend após getUser(token); a sessão é revalidada no banco.
create function celevari_access_private.exclusao_conta_validar(p_usuario uuid,p_sessao uuid,p_email text,p_aal text)
returns text language plpgsql security definer set search_path='' as $$
begin
 if p_usuario is null or p_sessao is null or p_email is null then return 'negado';end if;
 perform 1 from auth.users u where u.id=p_usuario and u.deleted_at is null and u.email_confirmed_at is not null
  and not coalesce(u.is_anonymous,false) and lower(btrim(u.email))=lower(btrim(p_email)) for update;
 if not found then return 'negado';end if;
 if exists(select 1 from public.administradores a where a.user_id=p_usuario) then return 'administrador';end if;
 if not exists(select 1 from auth.sessions s where s.id=p_sessao and s.user_id=p_usuario and (s.not_after is null or s.not_after>now())) then return 'negado';end if;
 if exists(select 1 from auth.mfa_factors f where f.user_id=p_usuario and f.status='verified')
  or exists(select 1 from public.formandos f where f.auth_user_id=p_usuario and f.arquivado_em is null)
  or celevari_access_private.equipe_ativa(p_usuario) then
  if p_aal is distinct from 'aal2' or not exists(select 1 from auth.sessions s where s.id=p_sessao and s.user_id=p_usuario and s.aal::text='aal2')
    or not exists(select 1 from auth.mfa_factors f where f.user_id=p_usuario and f.status='verified') then return 'mfa';end if;
 end if;
 return 'ok';
end;
$$;
revoke all on function celevari_access_private.exclusao_conta_validar(uuid,uuid,text,text) from public,anon,authenticated,service_role;

create function celevari_access_private.exclusao_conta_solicitar(p_usuario uuid,p_sessao uuid,p_email text,p_aal text,p_pedido uuid,p_hash text)
returns text language plpgsql security definer set search_path='' as $$
declare v text; r celevari_access_private.exclusoes_conta%rowtype; v_agora timestamptz:=clock_timestamp(); n int:=1; j timestamptz:=v_agora;
begin
 v:=celevari_access_private.exclusao_conta_validar(p_usuario,p_sessao,p_email,p_aal);
 if v<>'ok' then return v;end if;
 if p_pedido is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then return 'negado';end if;
 select * into r from celevari_access_private.exclusoes_conta where usuario_id=p_usuario for update;
 if found then
  if r.estado='concluido' then return 'negado';end if;
  if r.estado='confirmado' and r.expira_em>v_agora then return 'limite';end if;
  if r.solicitado_em>v_agora-interval '60 seconds' then return 'limite';end if;
  if r.janela_em>v_agora-interval '1 hour' then
   if r.envios>=3 then return 'limite';end if;
   n:=r.envios+1;j:=r.janela_em;
  end if;
 end if;
 insert into celevari_access_private.exclusoes_conta(usuario_id,sessao_id,pedido_id,codigo_hash,solicitado_em,expira_em,janela_em,envios,tentativas,estado)
 values(p_usuario,p_sessao,p_pedido,p_hash,v_agora,v_agora+interval '10 minutes',j,n,0,'pendente')
 on conflict(usuario_id) do update set sessao_id=excluded.sessao_id,pedido_id=excluded.pedido_id,codigo_hash=excluded.codigo_hash,
 solicitado_em=excluded.solicitado_em,expira_em=excluded.expira_em,janela_em=excluded.janela_em,envios=excluded.envios,tentativas=0,estado='pendente';
 return 'ok';
end;
$$;

create function celevari_access_private.exclusao_conta_confirmar(p_usuario uuid,p_sessao uuid,p_email text,p_aal text,p_pedido uuid,p_hash text)
returns text language plpgsql security definer set search_path='' as $$
declare v text; r celevari_access_private.exclusoes_conta%rowtype;
begin
 v:=celevari_access_private.exclusao_conta_validar(p_usuario,p_sessao,p_email,p_aal);
 if v<>'ok' then return v;end if;
 select * into r from celevari_access_private.exclusoes_conta where usuario_id=p_usuario for update;
 if not found or p_pedido is null or r.sessao_id<>p_sessao or r.pedido_id<>p_pedido or r.expira_em<=clock_timestamp() or r.estado='concluido' or r.tentativas>=5 then return 'codigo';end if;
 if p_hash is null or r.codigo_hash is distinct from p_hash then
  update celevari_access_private.exclusoes_conta set tentativas=tentativas+1 where usuario_id=p_usuario;
  return 'codigo';
 end if;
 -- Permite repetir exatamente a confirmação se a chamada Auth falhar; a conclusão consome o segredo.
 update celevari_access_private.exclusoes_conta set estado='confirmado' where usuario_id=p_usuario;
 return 'ok';
end;
$$;
create function public.exclusao_conta_solicitar(p_usuario uuid,p_sessao uuid,p_email text,p_aal text,p_pedido uuid,p_hash text)
returns text language sql security invoker set search_path='' as $$ select celevari_access_private.exclusao_conta_solicitar(p_usuario,p_sessao,p_email,p_aal,p_pedido,p_hash) $$;
create function public.exclusao_conta_confirmar(p_usuario uuid,p_sessao uuid,p_email text,p_aal text,p_pedido uuid,p_hash text)
returns text language sql security invoker set search_path='' as $$ select celevari_access_private.exclusao_conta_confirmar(p_usuario,p_sessao,p_email,p_aal,p_pedido,p_hash) $$;
revoke all on function celevari_access_private.exclusao_conta_solicitar(uuid,uuid,text,text,uuid,text),celevari_access_private.exclusao_conta_confirmar(uuid,uuid,text,text,uuid,text),public.exclusao_conta_solicitar(uuid,uuid,text,text,uuid,text),public.exclusao_conta_confirmar(uuid,uuid,text,text,uuid,text) from public,anon,authenticated;
grant execute on function celevari_access_private.exclusao_conta_solicitar(uuid,uuid,text,text,uuid,text),celevari_access_private.exclusao_conta_confirmar(uuid,uuid,text,text,uuid,text),public.exclusao_conta_solicitar(uuid,uuid,text,text,uuid,text),public.exclusao_conta_confirmar(uuid,uuid,text,text,uuid,text) to service_role;

-- A exclusão lógica irreversível do Auth e a retirada dos perfis ocorrem na
-- mesma transação. Não apagar formandos, presentes, pagamentos, aceites ou auditorias.
create function celevari_access_private.exclusao_conta_finalizar()
returns trigger language plpgsql security definer set search_path='' as $$
declare r celevari_access_private.exclusoes_conta%rowtype; v_ids uuid[];
begin
 if old.deleted_at is not null or new.deleted_at is null then return new;end if;
 select * into r from celevari_access_private.exclusoes_conta where usuario_id=new.id for update;
 if not found then return new;end if;
 if r.estado<>'confirmado' or r.expira_em<=clock_timestamp() or exists(select 1 from public.administradores a where a.user_id=new.id) then
  raise exception 'EXCLUSAO_CONTA_NAO_AUTORIZADA' using errcode='42501';
 end if;
 select coalesce(array_agg(f.id),'{}'::uuid[]) into v_ids from public.formandos f where f.auth_user_id=new.id;
 update public.formandos set publicado=false,arquivado_em=coalesce(arquivado_em,now()),auth_user_id=null,email=null,mensagem=null,foto_url=null where id=any(v_ids);
 update public.presentes set ativo=false where formando_id=any(v_ids) and ativo;
 delete from public.perfis_formandos_privados where formando_id=any(v_ids);
 delete from public.perfis_formandos where formando_id=any(v_ids);
 delete from celevari_access_private.perfil_complementos where formando_id=any(v_ids) or equipe_id in(select id from celevari_access_private.perfis_admin where user_id=new.id);
 update celevari_access_private.perfis_admin set publicado=false,nome='Conta excluída',username=null,bio=null,avatar_path=null,capa_path=null,nascimento=null where user_id=new.id;
 update celevari_access_private.moderadores set ativo=false,alterado_em=now() where user_id=new.id and ativo;
 update celevari_access_private.moderacao_midias set estado='rejeitada',decidido_em=now() where usuario_id=new.id and estado='pendente';
 update public.solicitacoes_cadastro_formando set status=case when status='pendente' then 'recusado' else status end,
  email='excluida+'||id::text||'@invalid.example' where auth_user_id=new.id;
 delete from celevari_access_private.seguidores_formandos where seguidor_id=new.id or formando_id=any(v_ids);
 delete from celevari_access_private.seguidores_admin where seguidor_id=new.id or perfil_id in(select id from celevari_access_private.perfis_admin where user_id=new.id);
 update celevari_access_private.exclusoes_conta set estado='concluido',codigo_hash=null,concluido_em=now() where usuario_id=new.id;
 return new;
end;
$$;
revoke all on function celevari_access_private.exclusao_conta_finalizar() from public,anon,authenticated,service_role;
create trigger celevari_exclusao_conta_finalizar after update of deleted_at on auth.users
for each row execute function celevari_access_private.exclusao_conta_finalizar();
-- Tokens antigos não são suficientes após a exclusão.
create or replace function celevari_access_private.conta_verificada()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=(select auth.uid()) and s.id::text=(select auth.jwt()->>'session_id')
 and (s.not_after is null or s.not_after>now()) and u.deleted_at is null
 and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false));
$$;

-- Confirma que o trigger concluiu a retirada do perfil antes de informar sucesso.
create function celevari_access_private.exclusao_conta_concluida(p_usuario uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from celevari_access_private.exclusoes_conta e join auth.users u on u.id=e.usuario_id
 where e.usuario_id=p_usuario and e.estado='concluido' and u.deleted_at is not null and e.codigo_hash is null)
$$;
create function public.exclusao_conta_concluida(p_usuario uuid)
returns boolean language sql stable security invoker set search_path='' as $$ select celevari_access_private.exclusao_conta_concluida(p_usuario) $$;
revoke all on function celevari_access_private.exclusao_conta_concluida(uuid),public.exclusao_conta_concluida(uuid) from public,anon,authenticated;
grant execute on function celevari_access_private.exclusao_conta_concluida(uuid),public.exclusao_conta_concluida(uuid) to service_role;

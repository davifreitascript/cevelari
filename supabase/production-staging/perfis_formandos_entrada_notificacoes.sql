-- Data de entrada do perfil e notificações sociais integradas à central existente.
begin;
create function celevari_access_private.perfil_entrada(p_formando_id uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare v_entrada text;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 select to_char(f.created_at at time zone 'America/Bahia','YYYY-MM') into v_entrada
 from public.formandos f where f.id=p_formando_id and f.arquivado_em is null
 and (f.publicado or (f.auth_user_id=auth.uid() and coalesce(public.is_formando_mfa(),false)));
 return v_entrada;
end;
$$;
create function public.perfil_entrada(p_formando_id uuid)
returns text language sql stable security invoker set search_path='' as $$
 select celevari_access_private.perfil_entrada(p_formando_id)
$$;

-- Histórico de eventos separado das relações ativas: primeiro follow após a ativação.
create table celevari_access_private.notificacoes_seguidores (
 id uuid primary key default gen_random_uuid(),
 formando_id uuid not null references public.formandos(id) on delete cascade,
 seguidor_id uuid not null references auth.users(id) on delete cascade,
 criado_em timestamptz not null default now(),
 unique(formando_id,seguidor_id)
);
create index notificacoes_seguidores_destino_data on celevari_access_private.notificacoes_seguidores(formando_id,criado_em desc,id desc);
alter table celevari_access_private.notificacoes_seguidores enable row level security;
revoke all on celevari_access_private.notificacoes_seguidores from public,anon,authenticated;

create function celevari_access_private.registrar_notificacao_seguidor()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- O relacionamento só é inserido após as verificações do RPC social.
 insert into celevari_access_private.notificacoes_seguidores(formando_id,seguidor_id,criado_em)
 values(new.formando_id,new.seguidor_id,new.criado_em) on conflict(formando_id,seguidor_id) do nothing;
 return new;
end;
$$;
revoke all on function celevari_access_private.registrar_notificacao_seguidor() from public,anon,authenticated;
create trigger seguidores_notificar_primeiro
after insert on celevari_access_private.seguidores_formandos
for each row execute function celevari_access_private.registrar_notificacao_seguidor();

-- O destinatário vem exclusivamente da sessão. A identidade de visitantes não é retornada.
create function celevari_access_private.notificacoes_social_formando()
returns table(id uuid,criado_em timestamptz,perfil_publico_id uuid,nome text,username text)
language plpgsql stable security definer set search_path='' as $$
declare v_id uuid:=public.meu_formando_id();
begin
 if auth.uid() is null or v_id is null or not coalesce(public.is_formando_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then
   raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501';
 end if;
 return query select n.id,n.criado_em,f.id,coalesce(p.nome_exibicao,f.nome)::text,p.username
 from celevari_access_private.notificacoes_seguidores n
 left join public.formandos f on f.auth_user_id=n.seguidor_id and f.publicado and f.arquivado_em is null
 left join public.perfis_formandos p on p.formando_id=f.id
 where n.formando_id=v_id
 order by n.criado_em desc,n.id desc limit 40;
end;
$$;
create function public.notificacoes_social_formando()
returns table(id uuid,criado_em timestamptz,perfil_publico_id uuid,nome text,username text)
language sql stable security invoker set search_path='' as $$
 select * from celevari_access_private.notificacoes_social_formando()
$$;
revoke all on function celevari_access_private.perfil_entrada(uuid),public.perfil_entrada(uuid),celevari_access_private.notificacoes_social_formando(),public.notificacoes_social_formando() from public,anon,authenticated;
grant execute on function celevari_access_private.perfil_entrada(uuid),public.perfil_entrada(uuid),celevari_access_private.notificacoes_social_formando(),public.notificacoes_social_formando() to authenticated;
commit;

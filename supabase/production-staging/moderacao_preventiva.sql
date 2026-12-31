-- Celevari: moderação preventiva v1 (aplicar somente após homologação autorizada).
begin;
create table celevari_access_private.moderacao_termos (
 id uuid primary key default gen_random_uuid(), termo text not null unique check(char_length(termo) between 2 and 60),
 ativo boolean not null default true, criado_em timestamptz not null default now()
);
create table celevari_access_private.moderacao_midias (
 id uuid primary key default gen_random_uuid(), usuario_id uuid not null references auth.users(id) on delete cascade,
 perfil_id uuid not null, bucket text not null check(bucket in ('perfis-formandos','perfis-administradores')),
 caminho text not null check(caminho ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp)$'),
 destino text not null check(destino in ('avatar','capa')),
 estado text not null default 'pendente' check(estado in ('pendente','aprovada','rejeitada')),
 criado_em timestamptz not null default now(), decidido_em timestamptz, decidido_por uuid references auth.users(id) on delete set null,
 unique(bucket,caminho), check(split_part(caminho,'/',1)=perfil_id::text)
);
create index moderacao_midias_fila on celevari_access_private.moderacao_midias(estado,criado_em);
create index moderacao_midias_usuario on celevari_access_private.moderacao_midias(usuario_id,criado_em desc);
create table celevari_access_private.moderacao_denuncias (
 id uuid primary key default gen_random_uuid(), denunciante uuid not null references auth.users(id) on delete cascade,
 perfil_id uuid not null, motivo text not null check(motivo in ('ofensa','imagem','assedio','fraude','outro')),
 estado text not null default 'pendente' check(estado in ('pendente','encerrada')),
 criado_em timestamptz not null default now(), decidido_em timestamptz, decidido_por uuid references auth.users(id) on delete set null
);
create unique index moderacao_denuncia_pendente on celevari_access_private.moderacao_denuncias(denunciante,perfil_id) where estado='pendente';
create index moderacao_denuncias_fila on celevari_access_private.moderacao_denuncias(estado,criado_em);
alter table celevari_access_private.moderacao_termos enable row level security;
alter table celevari_access_private.moderacao_midias enable row level security;
alter table celevari_access_private.moderacao_denuncias enable row level security;
revoke all on celevari_access_private.moderacao_termos,celevari_access_private.moderacao_midias,celevari_access_private.moderacao_denuncias from public,anon,authenticated;
-- Sem palavras ambíguas curtas ou correspondência de substring em nomes próprios.
insert into celevari_access_private.moderacao_termos(termo) values ('caralho'),('porra'),('foder'),('merda'),('filho da puta'),('vai tomar no cu'),('vai se foder'),('arrombado'),('desgracado');
create function celevari_access_private.moderacao_normalizar(p text)
returns text language sql immutable set search_path='' as $$
 select btrim(regexp_replace(translate(lower(normalize(coalesce(p,''),NFKC)),'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn'),'[^a-z0-9]+',' ','g'))
$$;
create function celevari_access_private.moderacao_texto(p text,p_username boolean default false)
returns void language plpgsql stable security definer set search_path='' as $$
declare v text:=celevari_access_private.moderacao_normalizar(p); v_leet text; t record; padrao text; compacto text;
begin
 if v='' then return; end if;
 v_leet:=translate(v,'013457','oieast');
 for t in select termo from celevari_access_private.moderacao_termos where ativo loop
  -- Normalização transforma a lista em alfabeto seguro; nunca executa regex fornecida por usuários.
  compacto:=replace(celevari_access_private.moderacao_normalizar(t.termo),' ','');
  padrao:=regexp_replace(compacto,'(.)','\1 *','g');
  padrao:=rtrim(padrao,' *');
  if padrao<>'' and (v ~ ('(^| )'||padrao||'( |$)') or v_leet ~ ('(^| )'||padrao||'( |$)')
    or (p_username and char_length(compacto)>=5 and (strpos(replace(v,' ',''),compacto)>0 or strpos(replace(v_leet,' ',''),compacto)>0))) then
   raise exception 'MODERACAO_TEXTO_REJEITADO' using errcode='22023';
  end if;
 end loop;
end;
$$;
create function celevari_access_private.moderacao_verificar_midia(p_perfil uuid,p_bucket text,p_caminho text,p_destino text)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if p_caminho is null then return; end if;
 if not exists(select 1 from celevari_access_private.moderacao_midias m where m.perfil_id=p_perfil and m.bucket=p_bucket and m.caminho=p_caminho and m.destino=p_destino and m.estado='aprovada') then
  raise exception 'MODERACAO_MIDIA_NAO_APROVADA' using errcode='22023';
 end if;
end;
$$;
-- Triggers AFTER avaliam INSERT/UPDATE efetivos (inclusive UPSERT); valores históricos inalterados permanecem.
create function celevari_access_private.moderacao_perfil_trigger()
returns trigger language plpgsql security definer set search_path='' as $$
declare n jsonb:=to_jsonb(new); o jsonb:='{}'; campo text; perfil uuid; bucket text;
begin
 if tg_op='UPDATE' then o:=to_jsonb(old); end if;
 if tg_table_name='formandos' then
  foreach campo in array array['nome','mensagem'] loop
   if n->>campo is distinct from o->>campo then perform celevari_access_private.moderacao_texto(n->>campo); end if;
  end loop;
  return new;
 end if;
 foreach campo in array array['nome','nome_exibicao','username','bio'] loop
  if n->>campo is distinct from o->>campo then perform celevari_access_private.moderacao_texto(n->>campo,campo='username'); end if;
 end loop;
 if tg_table_name='perfis_formandos' then perfil:=(n->>'formando_id')::uuid;bucket:='perfis-formandos';
 else perfil:=(n->>'id')::uuid;bucket:='perfis-administradores';end if;
 if n->>'avatar_path' is distinct from o->>'avatar_path' then perform celevari_access_private.moderacao_verificar_midia(perfil,bucket,n->>'avatar_path','avatar');end if;
 if n->>'capa_path' is distinct from o->>'capa_path' then perform celevari_access_private.moderacao_verificar_midia(perfil,bucket,n->>'capa_path','capa');end if;
 return new;
end;
$$;
create trigger moderacao_formando_texto after insert or update on public.formandos for each row execute function celevari_access_private.moderacao_perfil_trigger();
create trigger moderacao_formando_perfil after insert or update on public.perfis_formandos for each row execute function celevari_access_private.moderacao_perfil_trigger();
create trigger moderacao_admin_perfil after insert or update on celevari_access_private.perfis_admin for each row execute function celevari_access_private.moderacao_perfil_trigger();
revoke all on function celevari_access_private.moderacao_normalizar(text),celevari_access_private.moderacao_texto(text,boolean),celevari_access_private.moderacao_verificar_midia(uuid,text,text,text),celevari_access_private.moderacao_perfil_trigger() from public,anon,authenticated;

-- Bucket de quarentena: apenas revisores com MFA podem ler; escrita somente pelo backend.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('moderacao-perfis','moderacao-perfis',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy moderacao_quarentena_leitura on storage.objects for select to authenticated using(bucket_id='moderacao-perfis' and (select public.is_admin_mfa()));
create policy moderacao_quarentena_anon on storage.objects as restrictive for select to anon using(bucket_id<>'moderacao-perfis');
create policy moderacao_quarentena_restringir on storage.objects as restrictive for select to authenticated using(bucket_id<>'moderacao-perfis' or (select public.is_admin_mfa()));
create policy moderacao_quarentena_insert on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id<>'moderacao-perfis');
create policy moderacao_quarentena_update on storage.objects as restrictive for update to anon,authenticated using(bucket_id<>'moderacao-perfis') with check(bucket_id<>'moderacao-perfis');
create policy moderacao_quarentena_delete on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'moderacao-perfis');

-- O proprietário com MFA consegue visualizar uma mídia aprovada antes de vinculá-la.
create function celevari_access_private.moderacao_midia_propria_aprovada(p_caminho text)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.is_formando_mfa(),false) and coalesce(celevari_access_private.acesso_site(),false) and exists(
  select 1 from celevari_access_private.moderacao_midias m where m.bucket='perfis-formandos' and m.caminho=p_caminho
  and m.usuario_id=auth.uid() and m.perfil_id=public.meu_formando_id() and m.estado='aprovada')
$$;
revoke all on function celevari_access_private.moderacao_midia_propria_aprovada(text) from public,anon,authenticated;
grant execute on function celevari_access_private.moderacao_midia_propria_aprovada(text) to authenticated;
alter policy perfil_imagem_leitura on storage.objects using(bucket_id='perfis-formandos' and (exists(select 1 from public.perfis_formandos p where objects.name=p.avatar_path or objects.name=p.capa_path) or celevari_access_private.moderacao_midia_propria_aprovada(name)));
alter policy perfil_imagem_limitar_leitura on storage.objects using(bucket_id<>'perfis-formandos' or exists(select 1 from public.perfis_formandos p where objects.name=p.avatar_path or objects.name=p.capa_path) or celevari_access_private.moderacao_midia_propria_aprovada(name));

-- RPC usado exclusivamente pela Edge Function, com revalidação da vinculação e do objeto.
create function public.moderacao_registrar_midia(p_usuario uuid,p_perfil uuid,p_bucket text,p_caminho text,p_destino text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v uuid;
begin
 if p_bucket='perfis-formandos' then
  if not exists(select 1 from public.formandos f where f.id=p_perfil and f.auth_user_id=p_usuario and f.arquivado_em is null) then raise exception 'MODERACAO_ACESSO_NEGADO'; end if;
 elsif p_bucket='perfis-administradores' then
  if not exists(select 1 from celevari_access_private.perfis_admin p join public.administradores a on a.user_id=p.user_id where p.id=p_perfil and p.user_id=p_usuario) then raise exception 'MODERACAO_ACESSO_NEGADO'; end if;
 else raise exception 'MODERACAO_DESTINO_INVALIDO';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,73091));
 if (select count(*) from celevari_access_private.moderacao_midias m where m.usuario_id=p_usuario and (m.estado='pendente' or m.criado_em>now()-interval '1 hour'))>=12 then raise exception 'MODERACAO_LIMITE';end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='moderacao-perfis' and o.name=p_bucket||'/'||p_caminho) then raise exception 'MODERACAO_ARQUIVO_INDISPONIVEL';end if;
 insert into celevari_access_private.moderacao_midias(usuario_id,perfil_id,bucket,caminho,destino) values(p_usuario,p_perfil,p_bucket,p_caminho,p_destino) returning id into v;return v;
end;
$$;
-- service_role tem bypass RLS; apenas grants necessários às RPCs invoker de backend.
grant usage on schema celevari_access_private to service_role;
grant select,insert,update on celevari_access_private.moderacao_midias to service_role;
grant select(id,user_id) on celevari_access_private.perfis_admin to service_role;
create function public.moderacao_dados_midia(p_id uuid)
returns table(bucket text,caminho text,estado text) language sql stable security invoker set search_path='' as $$
 select m.bucket,m.caminho,m.estado from celevari_access_private.moderacao_midias m where m.id=p_id
$$;
create function public.moderacao_decidir_midia(p_id uuid,p_aprovar boolean,p_revisor uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare m celevari_access_private.moderacao_midias%rowtype;
begin
 if p_aprovar is null or not exists(select 1 from public.administradores a where a.user_id=p_revisor) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 select * into m from celevari_access_private.moderacao_midias where id=p_id for update;
 if not found or m.estado<>'pendente' then return false;end if;
 if p_aprovar and not exists(select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.caminho) then raise exception 'MODERACAO_ARQUIVO_INDISPONIVEL';end if;
 update celevari_access_private.moderacao_midias set estado=case when p_aprovar then 'aprovada' else 'rejeitada' end,decidido_em=now(),decidido_por=p_revisor where id=p_id;return true;
end;
$$;
revoke all on function public.moderacao_registrar_midia(uuid,uuid,text,text,text),public.moderacao_dados_midia(uuid),public.moderacao_decidir_midia(uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function public.moderacao_registrar_midia(uuid,uuid,text,text,text),public.moderacao_dados_midia(uuid),public.moderacao_decidir_midia(uuid,boolean,uuid) to service_role;

create function celevari_access_private.moderacao_minhas_midias(p_bucket text)
returns table(id uuid,caminho text,destino text,estado text,criado_em timestamptz) language plpgsql stable security definer set search_path='' as $$
declare perfil uuid;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 if p_bucket='perfis-formandos' and public.is_formando_mfa() then perfil:=public.meu_formando_id();
 elsif p_bucket='perfis-administradores' and public.is_admin_mfa() then perfil:=public.meu_perfil_admin_id();
 else raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 return query select m.id,m.caminho,m.destino,m.estado,m.criado_em from celevari_access_private.moderacao_midias m where m.usuario_id=auth.uid() and m.perfil_id=perfil and m.bucket=p_bucket order by m.criado_em desc limit 40;
end;
$$;
create function public.moderacao_minhas_midias(p_bucket text) returns table(id uuid,caminho text,destino text,estado text,criado_em timestamptz) language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.moderacao_minhas_midias(p_bucket) $$;

create function celevari_access_private.moderacao_denunciar(p_perfil uuid,p_motivo text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 if not exists(select 1 from celevari_access_private.perfis_sociais_publicados p where p.id=p_perfil and p.user_id is distinct from auth.uid()) then raise exception 'MODERACAO_PERFIL_INDISPONIVEL';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,73092));
 if (select count(*) from celevari_access_private.moderacao_denuncias d where d.denunciante=auth.uid() and d.criado_em>now()-interval '24 hours')>=10 then raise exception 'MODERACAO_LIMITE';end if;
 insert into celevari_access_private.moderacao_denuncias(denunciante,perfil_id,motivo) values(auth.uid(),p_perfil,p_motivo) on conflict(denunciante,perfil_id) where estado='pendente' do nothing;
 return true;
end;
$$;
create function public.moderacao_denunciar(p_perfil uuid,p_motivo text) returns boolean language sql security invoker set search_path='' as $$ select celevari_access_private.moderacao_denunciar(p_perfil,p_motivo) $$;
create function celevari_access_private.moderacao_admin_listar()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then raise exception 'MODERACAO_ACESSO_NEGADO' using errcode='42501';end if;
 return jsonb_build_object('termos',coalesce((select jsonb_agg(to_jsonb(t) order by t.termo) from (select id,termo,ativo from celevari_access_private.moderacao_termos order by termo limit 300)t),'[]'::jsonb),
 'midias',coalesce((select jsonb_agg(to_jsonb(m) order by m.criado_em) from (select id,perfil_id,bucket,caminho,destino,estado,criado_em from celevari_access_private.moderacao_midias where estado='pendente' order by criado_em limit 100)m),'[]'::jsonb),
 'denuncias',coalesce((select jsonb_agg(to_jsonb(d) order by d.criado_em) from (select d.id,d.perfil_id,d.motivo,d.estado,d.criado_em,case when exists(select 1 from celevari_access_private.perfis_admin a where a.id=d.perfil_id) then 'administrador' else 'formando' end tipo from celevari_access_private.moderacao_denuncias d where d.estado='pendente' order by d.criado_em limit 100)d),'[]'::jsonb));
end;
$$;
create function public.moderacao_admin_listar() returns jsonb language sql stable security invoker set search_path='' as $$ select celevari_access_private.moderacao_admin_listar() $$;
create function celevari_access_private.moderacao_admin_termo(p_termo text,p_ativo boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare t text:=celevari_access_private.moderacao_normalizar(p_termo);
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 if char_length(t) not between 3 and 60 or p_ativo is null then raise exception 'MODERACAO_TERMO_INVALIDO';end if;
 insert into celevari_access_private.moderacao_termos(termo,ativo) values(t,p_ativo) on conflict(termo) do update set ativo=excluded.ativo;return true;
end;
$$;
create function public.moderacao_admin_termo(p_termo text,p_ativo boolean) returns boolean language sql security invoker set search_path='' as $$ select celevari_access_private.moderacao_admin_termo(p_termo,p_ativo) $$;
create function celevari_access_private.moderacao_admin_encerrar(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 update celevari_access_private.moderacao_denuncias set estado='encerrada',decidido_em=now(),decidido_por=auth.uid() where id=p_id and estado='pendente';return found;
end;
$$;
create function public.moderacao_admin_encerrar(p_id uuid) returns boolean language sql security invoker set search_path='' as $$ select celevari_access_private.moderacao_admin_encerrar(p_id) $$;
revoke all on function celevari_access_private.moderacao_minhas_midias(text),public.moderacao_minhas_midias(text),celevari_access_private.moderacao_denunciar(uuid,text),public.moderacao_denunciar(uuid,text),celevari_access_private.moderacao_admin_listar(),public.moderacao_admin_listar(),celevari_access_private.moderacao_admin_termo(text,boolean),public.moderacao_admin_termo(text,boolean),celevari_access_private.moderacao_admin_encerrar(uuid),public.moderacao_admin_encerrar(uuid) from public,anon,authenticated;
grant execute on function celevari_access_private.moderacao_minhas_midias(text),public.moderacao_minhas_midias(text),celevari_access_private.moderacao_denunciar(uuid,text),public.moderacao_denunciar(uuid,text),celevari_access_private.moderacao_admin_listar(),public.moderacao_admin_listar(),celevari_access_private.moderacao_admin_termo(text,boolean),public.moderacao_admin_termo(text,boolean),celevari_access_private.moderacao_admin_encerrar(uuid),public.moderacao_admin_encerrar(uuid) to authenticated;
commit;

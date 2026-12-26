-- Isolated disposable PostgreSQL fixture. Never execute in the Celevari database.
create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage; create schema celevari_private; create schema cron;
create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
create table auth.sessions(id uuid primary key,user_id uuid,aal text,not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
grant usage on schema auth,storage to anon,authenticated,service_role;
create table public.administradores(user_id uuid primary key);
create table public.formandos(id uuid primary key,auth_user_id uuid,arquivado_em timestamptz,publicado boolean not null);
create table public.presentes(id uuid primary key,ativo boolean);
create table public.config_pix_direto(id boolean primary key,modo text);
create table public.adesoes_pix_direto(formando_id uuid primary key,ativo boolean,chave_id uuid,chave_atualizada_em timestamptz);
create function public.pix_direto_chave_autorizada(p_id uuid) returns uuid language sql stable as $$select chave_id from public.adesoes_pix_direto where formando_id=p_id and ativo$$;
create table public.contribuicoes_pix_direto (
 id uuid primary key,presente_id uuid references public.presentes(id),formando_id uuid references public.formandos(id),
 presente_titulo text,formando_nome text,nome_contribuinte text,valor_centavos bigint not null check(valor_centavos between 1 and 999999999999),
 ambiente text check(ambiente in ('teste','producao')),txid text unique,recuperacao_hash text,
 chave_id uuid,chave_atualizada_em timestamptz,chave_snapshot text,titular_snapshot text,cidade_snapshot text,
 status text default 'aguardando_pagamento' check(status in ('aguardando_pagamento','recebido_informado')),criado_em timestamptz default now(),
 confirmado_em timestamptz,confirmado_por uuid,referencia_bancaria text,unique(ambiente,referencia_bancaria),
 check((status='aguardando_pagamento' and confirmado_em is null and confirmado_por is null and referencia_bancaria is null) or
 (status='recebido_informado' and confirmado_em is not null and confirmado_por is not null))
);
create table public.pix_direto_revisoes(contribuicao_id uuid primary key);
create table public.contribuicoes(presente_id uuid,valor numeric,ambiente_pagamento text,status text);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
create function public.confirmar_pix_direto_assistido(uuid,boolean) returns boolean language sql as $$select false$$;
create function public.confirmar_recebimento_pix_direto(uuid,text,bigint,text,boolean) returns boolean language sql as $$select false$$;

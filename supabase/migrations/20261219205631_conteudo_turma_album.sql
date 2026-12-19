create table public.turma_site (
 id int primary key default 1 check(id=1),
 titulo text not null check(length(trim(titulo)) between 1 and 100),
 historia text not null check(length(trim(historia)) between 1 and 5000)
);
create table public.album_site (
 arquivo text primary key check(arquivo ~ '^[a-f0-9-]{36}[.]jpg$'),
 legenda text not null check(length(trim(legenda)) between 1 and 180),
 publicada boolean not null default false,
 criada timestamptz not null default now()
);
insert into public.turma_site(titulo,historia) values ('Nossa turma','Cada formando tem uma história. Conheça as pessoas que dividiram esta caminhada.');
alter table public.turma_site enable row level security;
revoke all on public.turma_site from public,anon,authenticated;
grant select on public.turma_site to anon,authenticated;
grant update(titulo,historia) on public.turma_site to authenticated;
create policy leitura on public.turma_site for select to anon,authenticated using (true);
create policy edicao on public.turma_site for all to authenticated using ((select public.is_admin()) and (select auth.jwt()->>'aal')='aal2');
alter table public.album_site enable row level security;
revoke all on public.album_site from public,anon,authenticated;
grant select on public.album_site to anon,authenticated;
grant insert,delete,update(legenda,publicada) on public.album_site to authenticated;
create policy leitura on public.album_site for select to anon,authenticated using (publicada);
create policy edicao on public.album_site for all to authenticated using ((select public.is_admin()) and (select auth.jwt()->>'aal')='aal2');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('album-turma','album-turma',false,5242880,array['image/jpeg']);
create policy album_publicado on storage.objects for select to anon,authenticated
 using(bucket_id='album-turma' and exists(select 1 from public.album_site a where a.arquivo=objects.name and a.publicada));
create policy album_admin on storage.objects for all to authenticated
 using(bucket_id='album-turma' and (select public.is_admin()) and (select auth.jwt()->>'aal')='aal2');
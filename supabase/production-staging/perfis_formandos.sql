-- Alteração aditiva. Aplicar somente após aprovação; não modifica registros atuais.
begin;
create table public.perfis_formandos (
  formando_id uuid primary key references public.formandos(id) on delete cascade,
  bio text check (bio is null or char_length(bio) <= 300),
  avatar_path text,
  capa_path text,
  cor text not null default '#9b794b' check (cor in ('#9b794b','#325f58','#536d9a','#795d87','#a05d65','#4d4d50')),
  posicao_capa smallint not null default 50 check (posicao_capa between 0 and 100),
  constraint perfil_avatar_proprio check (avatar_path is null or avatar_path ~ ('^' || formando_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$')),
  constraint perfil_capa_propria check (capa_path is null or capa_path ~ ('^' || formando_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$'))
);
alter table public.perfis_formandos enable row level security;
revoke all on public.perfis_formandos from public, anon, authenticated;
grant select, insert, update on public.perfis_formandos to authenticated;
grant all on public.perfis_formandos to service_role;
create policy perfil_leitura on public.perfis_formandos for select to authenticated
using (
  ((select celevari_access_private.acesso_site()) and public.formando_publicado(formando_id))
  or ((select public.meu_formando_id()) = formando_id and (select public.is_formando_mfa()))
  or (select public.is_admin_mfa())
);
create policy perfil_insercao on public.perfis_formandos for insert to authenticated
with check ((select public.meu_formando_id()) = formando_id and (select public.is_formando_mfa()) and (select celevari_access_private.acesso_site()));
create policy perfil_edicao on public.perfis_formandos for update to authenticated
using ((select public.meu_formando_id()) = formando_id and (select public.is_formando_mfa()) and (select celevari_access_private.acesso_site()))
with check ((select public.meu_formando_id()) = formando_id and (select public.is_formando_mfa()) and (select celevari_access_private.acesso_site()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('perfis-formandos','perfis-formandos',false,5242880,array['image/jpeg','image/png','image/webp']);
-- A Edge Function usa service_role para validar conteúdo e enviar; clientes não podem contornar.
create policy perfil_bloquear_upload_direto on storage.objects as restrictive for insert to anon, authenticated
with check (bucket_id <> 'perfis-formandos');
create policy perfil_bloquear_update_direto on storage.objects as restrictive for update to anon, authenticated
using (bucket_id <> 'perfis-formandos') with check (bucket_id <> 'perfis-formandos');
create policy perfil_bloquear_delete_direto on storage.objects as restrictive for delete to anon, authenticated
using (bucket_id <> 'perfis-formandos');
create policy perfil_imagem_leitura on storage.objects for select to authenticated
using (bucket_id = 'perfis-formandos' and exists (
  select 1 from public.perfis_formandos p where objects.name in (p.avatar_path,p.capa_path)
));
-- Mesmo que novas policies permissivas sejam adicionadas, exigir acesso a um perfil visível.
create policy perfil_imagem_limitar_leitura on storage.objects as restrictive for select to authenticated
using (bucket_id <> 'perfis-formandos' or exists (
  select 1 from public.perfis_formandos p where objects.name in (p.avatar_path,p.capa_path)
));
create policy perfil_imagem_anon on storage.objects as restrictive for select to anon
using (bucket_id <> 'perfis-formandos');
commit;

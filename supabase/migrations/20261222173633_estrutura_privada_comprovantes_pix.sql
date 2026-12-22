create table celevari_private.pix_comprovantes (
 id uuid primary key default gen_random_uuid(),
 contribuicao_id uuid not null references public.contribuicoes_pix_direto(id),
 arquivo text not null unique,
 sha256 text not null unique check (sha256 ~ '^[a-f0-9]{64}$'),
 mime text not null check (mime in ('application/pdf','image/jpeg','image/png')),
 tamanho integer not null check (tamanho between 1 and 5242880),
 criado_em timestamptz not null default now(),
 decisao text not null default 'pendente' check (decisao in ('pendente','aprovado','rejeitado')),
 decidido_em timestamptz,
 decidido_por uuid,
 motivo text,
 check ((decisao='pendente' and decidido_em is null and decidido_por is null) or (decisao<>'pendente' and decidido_em is not null and decidido_por is not null))
);
alter table celevari_private.pix_comprovantes enable row level security;
revoke all on celevari_private.pix_comprovantes from public,anon,authenticated;
create unique index pix_comprovante_ativo on celevari_private.pix_comprovantes(contribuicao_id) where decisao in ('pendente','aprovado');
create policy pix_comprovantes_leitura_admin on storage.objects for select to authenticated using (bucket_id='pix-comprovantes' and (select public.is_admin_mfa()));
create policy pix_comprovantes_restringir_leitura on storage.objects as restrictive for select to anon,authenticated using (bucket_id<>'pix-comprovantes' or (select public.is_admin_mfa()));
create policy pix_comprovantes_bloquear_insert on storage.objects as restrictive for insert to anon,authenticated with check (bucket_id<>'pix-comprovantes');
create policy pix_comprovantes_bloquear_update on storage.objects as restrictive for update to anon,authenticated using (bucket_id<>'pix-comprovantes') with check (bucket_id<>'pix-comprovantes');
create policy pix_comprovantes_bloquear_delete on storage.objects as restrictive for delete to anon,authenticated using (bucket_id<>'pix-comprovantes');

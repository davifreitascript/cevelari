-- Aplicar somente após autorização. Reutiliza public.formandos.id (UUID PK já existente).
-- Preserva cadastro aprovado, edição do titular, moderação, publicação e arquivamento.
begin;

-- O arquivo antigo era invoker e exigia atualização ampla da tabela. Isola a
-- operação atômica numa função interna; a entrada pública continua SECURITY INVOKER.
create function celevari_access_private.arquivar_formando(p_formando_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or public.is_admin_mfa() is distinct from true then
    raise exception 'ACESSO_NEGADO' using errcode='42501';
  end if;
  update public.formandos
    set arquivado_em=now(), publicado=false, auth_user_id=null
    where id=p_formando_id and arquivado_em is null;
  if not found then return false; end if;
  update public.presentes set ativo=false
    where formando_id=p_formando_id and ativo is true;
  return true;
end;
$$;
revoke all on function celevari_access_private.arquivar_formando(uuid) from public,anon,authenticated;
grant execute on function celevari_access_private.arquivar_formando(uuid) to authenticated;
create or replace function public.arquivar_formando(p_formando_id uuid)
returns boolean language sql security invoker set search_path='' as $$
  select celevari_access_private.arquivar_formando(p_formando_id)
$$;
revoke all on function public.arquivar_formando(uuid) from public,anon,authenticated;
grant execute on function public.arquivar_formando(uuid) to authenticated;

-- As únicas alterações diretas concedidas à aplicação são o status de publicação.
-- A equipe não pode trocar nome, curso, mensagem, foto, e-mail, vínculo ou UUID,
-- nem inserir/excluir diretamente. O cadastro usa o fluxo existente com service_role.
revoke insert, update, delete on public.formandos from public,anon,authenticated;
revoke update(id,nome,curso,mensagem,foto_url,publicado,created_at,email,auth_user_id,arquivado_em)
  on public.formandos from public,anon,authenticated;
grant update(publicado) on public.formandos to authenticated;
drop policy "Admin gerencia formandos" on public.formandos;
create policy "Admin consulta formandos" on public.formandos for select to authenticated
  using ((select public.is_admin_mfa()));
create policy "Admin altera somente publicacao de formando ativo" on public.formandos for update to authenticated
  using (arquivado_em is null and (select public.is_admin_mfa()))
  with check (arquivado_em is null and (select public.is_admin_mfa()));

-- Impede troca do identificador mesmo em escrita privilegiada acidental.
create function celevari_access_private.formando_id_imutavel()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.id is distinct from old.id then
    raise exception 'ID_FORMANDO_IMUTAVEL' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function celevari_access_private.formando_id_imutavel() from public,anon,authenticated;
create trigger formando_id_imutavel before update of id on public.formandos
for each row execute function celevari_access_private.formando_id_imutavel();

-- O fluxo de cadastro/limpeza de arquivos continua no backend privilegiado.
-- Administradores não podem apagar diretamente a foto original de outro perfil.
create policy formando_foto_bloquear_exclusao_direta on storage.objects
  as restrictive for delete to anon,authenticated using (bucket_id <> 'formandos');

notify pgrst, 'reload schema';
commit;

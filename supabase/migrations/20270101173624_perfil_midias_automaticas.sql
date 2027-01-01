-- Aprovação e vínculo são atômicos. Sem reaplicar histórico nem alterar RLS.
create function celevari_access_private.perfil_midia_aprovada()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.estado<>'pendente' or new.estado<>'aprovada' then return new;end if;
 -- Importação inicial do Google tem regras próprias mais restritivas.
 if exists(select 1 from celevari_access_private.avatar_google_inicial a where a.midia_id=new.id) then return new;end if;
 if not exists(select 1 from storage.objects o where o.bucket_id=new.bucket and o.name=new.caminho) then
  raise exception 'MODERACAO_ARQUIVO_INDISPONIVEL';
 end if;
 -- Mesmo lock usado no salvamento do titular, serializando imagem e edição.
 if new.bucket='perfis-formandos' then
  perform 1 from public.formandos f where f.id=new.perfil_id and f.auth_user_id=new.usuario_id and f.arquivado_em is null for update;
 elsif new.bucket='perfis-administradores' then
  perform 1 from celevari_access_private.perfis_admin p where p.id=new.perfil_id and p.user_id=new.usuario_id and celevari_access_private.equipe_ativa(new.usuario_id) for update;
 else return new;end if;
 if not found then return new;end if;
 -- Uma revisão tardia nunca substitui um envio posterior já aprovado.
 if exists(select 1 from celevari_access_private.moderacao_midias m
  where m.perfil_id=new.perfil_id and m.usuario_id=new.usuario_id and m.bucket=new.bucket and m.destino=new.destino
  and m.estado='aprovada' and (m.criado_em,m.id)>(new.criado_em,new.id)) then return new;end if;
 if new.bucket='perfis-formandos' then
  if new.destino='avatar' then
   insert into public.perfis_formandos(formando_id,avatar_path) values(new.perfil_id,new.caminho)
   on conflict(formando_id) do update set avatar_path=excluded.avatar_path;
  elsif new.destino='capa' then
   insert into public.perfis_formandos(formando_id,capa_path,posicao_capa) values(new.perfil_id,new.caminho,50)
   on conflict(formando_id) do update set capa_path=excluded.capa_path,posicao_capa=50;
  end if;
 else
  if new.destino='avatar' then
   update celevari_access_private.perfis_admin set avatar_path=new.caminho where id=new.perfil_id and user_id=new.usuario_id;
  elsif new.destino='capa' then
   update celevari_access_private.perfis_admin set capa_path=new.caminho,posicao_capa=50 where id=new.perfil_id and user_id=new.usuario_id;
  end if;
 end if;
 return new;
end;
$$;
revoke all on function celevari_access_private.perfil_midia_aprovada() from public,anon,authenticated,service_role;
create trigger perfil_midia_promover after update of estado on celevari_access_private.moderacao_midias
for each row execute function celevari_access_private.perfil_midia_aprovada();

-- Não aceitar caminhos de mídia do cliente novo. O servidor lê a versão oficial
-- sob lock; editar bio/nome não reverte uma aprovação simultânea.
create function celevari_access_private.perfil_salvar_v3(p_nome text,p_nascimento date,p_bio text,p_cor text,p_username text,p_complementos jsonb,p_equipe boolean,p_publicado boolean,p_remover_capa boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_avatar text; v_capa text; v_pos smallint:=50;
begin
 if auth.uid() is null or p_equipe is null or p_remover_capa is null then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 v_id:=case when p_equipe then public.meu_perfil_admin_id() else public.meu_formando_id() end;
 if v_id is null or not coalesce(celevari_access_private.perfil_complementos_titular(v_id,p_equipe),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 if p_equipe then
  select p.avatar_path,p.capa_path,p.posicao_capa into v_avatar,v_capa,v_pos
   from celevari_access_private.perfis_admin p where p.id=v_id and p.user_id=auth.uid() for update;
  if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 else
  perform 1 from public.formandos f where f.id=v_id and f.auth_user_id=auth.uid() and f.arquivado_em is null for update;
  if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
  select p.avatar_path,p.capa_path,p.posicao_capa into v_avatar,v_capa,v_pos from public.perfis_formandos p where p.formando_id=v_id for update;
 end if;
 if p_remover_capa then v_capa:=null;v_pos:=50;end if;
 if p_equipe then
  return public.admin_perfil_salvar_v2(p_nome,p_nascimento,p_bio,v_avatar,v_capa,p_cor,coalesce(v_pos,50)::smallint,p_username,p_publicado,p_complementos);
 end if;
 return public.salvar_perfil_social_v2(p_nome,p_nascimento,p_bio,v_avatar,v_capa,p_cor,coalesce(v_pos,50)::smallint,p_username,p_complementos);
end;
$$;
create function public.perfil_salvar_v3(p_nome text,p_nascimento date,p_bio text,p_cor text,p_username text,p_complementos jsonb,p_equipe boolean,p_publicado boolean,p_remover_capa boolean)
returns jsonb language sql security invoker set search_path='' as $$
 select celevari_access_private.perfil_salvar_v3(p_nome,p_nascimento,p_bio,p_cor,p_username,p_complementos,p_equipe,p_publicado,p_remover_capa)
$$;
revoke all on function celevari_access_private.perfil_salvar_v3(text,date,text,text,text,jsonb,boolean,boolean,boolean),public.perfil_salvar_v3(text,date,text,text,text,jsonb,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function celevari_access_private.perfil_salvar_v3(text,date,text,text,text,jsonb,boolean,boolean,boolean),public.perfil_salvar_v3(text,date,text,text,text,jsonb,boolean,boolean,boolean) to authenticated;

-- Alteração aditiva: nome de exibição, nascimento privado e intervalo de 14 dias.
begin;
alter table public.perfis_formandos add column nome_exibicao text
  check (nome_exibicao is null or (char_length(nome_exibicao) between 2 and 50 and nome_exibicao = btrim(nome_exibicao) and nome_exibicao !~ '[[:cntrl:]]'));
-- Clientes antigos mantêm acesso aos campos existentes, mas não podem contornar a regra do nome.
revoke insert, update on public.perfis_formandos from public, anon, authenticated;
grant insert (formando_id,bio,avatar_path,capa_path,cor,posicao_capa), update (formando_id,bio,avatar_path,capa_path,cor,posicao_capa) on public.perfis_formandos to authenticated;

create table public.perfis_formandos_privados (
  formando_id uuid primary key references public.formandos(id) on delete cascade,
  nascimento date check (nascimento is null or nascimento >= date '1900-01-01'),
  nome_alterado_em timestamptz
);
alter table public.perfis_formandos_privados enable row level security;
revoke all on public.perfis_formandos_privados from public,anon,authenticated;
grant select on public.perfis_formandos_privados to authenticated;
grant all on public.perfis_formandos_privados to service_role;
create policy perfil_privado_proprietario on public.perfis_formandos_privados for select to authenticated
using (formando_id = (select public.meu_formando_id()) and (select public.is_formando_mfa()) and (select celevari_access_private.acesso_site()));

-- A função privilegiada vive no schema interno; o RPC público é invoker.
create function celevari_access_private.salvar_meu_perfil(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid; v_base text; v_nome text; v_nome_anterior text; v_nome_exibicao text;
  v_perfil public.perfis_formandos%rowtype; v_privado public.perfis_formandos_privados%rowtype;
  v_agora timestamptz := clock_timestamp();
begin
  v_id := public.meu_formando_id();
  if auth.uid() is null or v_id is null or not coalesce(public.is_formando_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then
    raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';
  end if;
  select f.nome into v_base from public.formandos f where f.id=v_id and f.arquivado_em is null;
  if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
  if p_nascimento is not null and (p_nascimento < date '1900-01-01' or p_nascimento > (v_agora at time zone 'America/Bahia')::date) then
    raise exception 'PERFIL_NASCIMENTO_INVALIDO' using errcode='22023';
  end if;
  insert into public.perfis_formandos_privados(formando_id) values(v_id) on conflict (formando_id) do nothing;
  select * into v_privado from public.perfis_formandos_privados where formando_id=v_id for update;
  select p.nome_exibicao into v_nome_exibicao from public.perfis_formandos p where p.formando_id=v_id;
  v_nome_anterior:=coalesce(v_nome_exibicao,v_base);
  v_nome:=case when p_nome is null then v_nome_anterior else btrim(regexp_replace(p_nome,'[[:space:]]+',' ','g')) end;
  if v_nome is distinct from v_nome_anterior then
    if v_nome is null or char_length(v_nome) not between 2 and 50 or v_nome ~ '[[:cntrl:]]' then
      raise exception 'PERFIL_NOME_INVALIDO' using errcode='22023';
    end if;
    if v_privado.nome_alterado_em is not null and v_agora < v_privado.nome_alterado_em + interval '336 hours' then
      raise exception 'PERFIL_NOME_INTERVALO' using errcode='P0001';
    end if;
    v_nome_exibicao:=nullif(v_nome,v_base);
    v_privado.nome_alterado_em:=v_agora;
  end if;
  insert into public.perfis_formandos(formando_id,bio,avatar_path,capa_path,cor,posicao_capa,nome_exibicao)
    values(v_id,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa,v_nome_exibicao)
  on conflict(formando_id) do update set bio=excluded.bio,avatar_path=excluded.avatar_path,capa_path=excluded.capa_path,
    cor=excluded.cor,posicao_capa=excluded.posicao_capa,nome_exibicao=excluded.nome_exibicao
  returning * into v_perfil;
  update public.perfis_formandos_privados set nascimento=p_nascimento,nome_alterado_em=v_privado.nome_alterado_em where formando_id=v_id returning * into v_privado;
  return jsonb_build_object('perfil',to_jsonb(v_perfil),'privado',jsonb_build_object('nascimento',v_privado.nascimento,'nome_alterado_em',v_privado.nome_alterado_em));
end;
$$;
revoke all on function celevari_access_private.salvar_meu_perfil(text,date,text,text,text,text,smallint) from public,anon,authenticated;
grant execute on function celevari_access_private.salvar_meu_perfil(text,date,text,text,text,text,smallint) to authenticated;
create function public.salvar_meu_perfil(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint)
returns jsonb language sql security invoker set search_path = '' as $$
  select celevari_access_private.salvar_meu_perfil(p_nome,p_nascimento,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa)
$$;
revoke all on function public.salvar_meu_perfil(text,date,text,text,text,text,smallint) from public,anon,authenticated;
grant execute on function public.salvar_meu_perfil(text,date,text,text,text,text,smallint) to authenticated;

-- Nome de exibição nas páginas de visitantes. O nome do cadastro continua intacto.
create or replace function public.listar_formandos_publicos()
returns table(id uuid,nome text,curso text,mensagem text,foto_url text)
language sql stable security definer set search_path='' as $$
  select f.id,coalesce(p.nome_exibicao,f.nome)::text,f.curso::text,f.mensagem::text,f.foto_url::text
  from public.formandos f left join public.perfis_formandos p on p.formando_id=f.id
  where f.publicado is true and (celevari_access_private.acesso_site() or (auth.jwt()->>'role')='service_role')
$$;
commit;

create table public.aviso_manutencao_site (
  id integer primary key default 1 check (id = 1),
  ativo boolean not null default false,
  mensagem text not null default 'Estamos realizando uma manutenção. Algumas funcionalidades poderão apresentar instabilidade.'
    check (char_length(btrim(mensagem)) between 1 and 200),
  previsao_fim timestamptz,
  atualizado_em timestamptz not null default clock_timestamp(),
  constraint previsao_manutencao_valida check (
    (not ativo or previsao_fim is not null)
    and (previsao_fim is null or isfinite(previsao_fim))
  )
);
insert into public.aviso_manutencao_site default values;
alter table public.aviso_manutencao_site enable row level security;
revoke all on public.aviso_manutencao_site from public, anon, authenticated;
grant select on public.aviso_manutencao_site to anon, authenticated;
grant update (ativo, mensagem, previsao_fim) on public.aviso_manutencao_site to authenticated;
create policy manutencao_leitura on public.aviso_manutencao_site for select to anon, authenticated using (true);
create policy manutencao_edicao_admin on public.aviso_manutencao_site for update to authenticated
  using ((select public.is_admin_mfa())) with check ((select public.is_admin_mfa()));

create function public.validar_aviso_manutencao_site() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.ativo and (new.previsao_fim is null or new.previsao_fim <= statement_timestamp()) then
    raise exception 'PREVISAO_INVALIDA' using errcode = '22023';
  end if;
  new.mensagem := btrim(new.mensagem);
  new.atualizado_em := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.validar_aviso_manutencao_site() from public, anon, authenticated;
create trigger validar_aviso_manutencao_site before update on public.aviso_manutencao_site
  for each row execute function public.validar_aviso_manutencao_site();

create function public.consultar_aviso_manutencao() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'ativo', ativo,
    'mensagem', mensagem,
    'previsao_fim', previsao_fim,
    'atualizado_em', atualizado_em,
    'agora_servidor', statement_timestamp()
  ) from public.aviso_manutencao_site where id = 1;
$$;
revoke all on function public.consultar_aviso_manutencao() from public, anon, authenticated;
grant execute on function public.consultar_aviso_manutencao() to anon, authenticated;
notify pgrst, 'reload schema';

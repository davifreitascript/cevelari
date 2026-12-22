create table celevari_private.reservas_convites (token_hash text primary key, reserva uuid not null, criada_em timestamptz not null default now());
alter table celevari_private.reservas_convites enable row level security;
revoke all on celevari_private.reservas_convites from public,anon,authenticated;
create function public.reservar_convite_cadastro(p_hash text,p_reserva uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
if p_reserva is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then return false; end if;
perform 1 from public.links_cadastro_formandos where token_hash=p_hash and usado_em is null and expira_em>now() for update;
if not found then return false; end if;
insert into celevari_private.reservas_convites(token_hash,reserva) values(p_hash,p_reserva) on conflict do nothing;
return found;
end; $$;
create function public.liberar_convite_cadastro(p_hash text,p_reserva uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
delete from celevari_private.reservas_convites where token_hash=p_hash and reserva=p_reserva;
return found;
end; $$;
revoke all on function public.reservar_convite_cadastro(text,uuid),public.liberar_convite_cadastro(text,uuid) from public,anon,authenticated;
grant execute on function public.reservar_convite_cadastro(text,uuid),public.liberar_convite_cadastro(text,uuid) to service_role;

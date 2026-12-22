create table celevari_private.validacao_convite_limites (chave text primary key, janela timestamptz not null, tentativas integer not null);
alter table celevari_private.validacao_convite_limites enable row level security;
revoke all on celevari_private.validacao_convite_limites from public, anon, authenticated;
create function public.reservar_validacao_convite(p_chave text) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; j timestamptz := date_trunc('minute',now());
begin
if p_chave is null or p_chave !~ '^[a-f0-9]{64}$' then return false; end if;
insert into celevari_private.validacao_convite_limites as l values(p_chave,j,1)
on conflict(chave) do update set janela=j,tentativas=case when l.janela=j then least(l.tentativas+1,21) else 1 end returning tentativas into n;
return n<=20;
end; $$;
revoke all on function public.reservar_validacao_convite(text) from public,anon,authenticated;
grant execute on function public.reservar_validacao_convite(text) to service_role;;

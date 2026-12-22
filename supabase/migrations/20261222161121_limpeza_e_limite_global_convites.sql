create index if not exists validacao_convite_janela_idx on celevari_private.validacao_convite_limites(janela);
create or replace function public.reservar_validacao_convite(p_chave text) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; j timestamptz := date_trunc('minute',now());
begin
if p_chave is null or p_chave !~ '^[a-f0-9]{64}$' then return false; end if;
insert into celevari_private.validacao_convite_limites as l values('global',j,1)
on conflict(chave) do update set janela=j,tentativas=case when l.janela=j then least(l.tentativas+1,301) else 1 end returning tentativas into n;
if n>300 then return false; end if;
insert into celevari_private.validacao_convite_limites as l values(p_chave,j,1)
on conflict(chave) do update set janela=j,tentativas=case when l.janela=j then least(l.tentativas+1,21) else 1 end returning tentativas into n;
return n<=20;
end; $$;
select cron.schedule('limpar-contadores-convites','17 * * * *',$job$delete from celevari_private.validacao_convite_limites where janela < now() - interval '1 hour'$job$);;

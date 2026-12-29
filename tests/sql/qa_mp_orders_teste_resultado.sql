alter table mp_orders_teste.eventos add column resultado_consulta text
  check (resultado_consulta in ('pendente','aprovado','outro'));
create function public.mp_teste_finalizar_consulta(p_evento_id text, p_tentativa uuid, p_resultado text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_alterado integer;
begin
 if p_resultado not in ('pendente','aprovado','outro') or p_resultado is null then return false; end if;
 update mp_orders_teste.eventos
 set estado='concluido', resultado_consulta=p_resultado, tentativa=null, bloqueado_ate=null, atualizado_em=pg_catalog.now()
 where evento_id=p_evento_id and tentativa=p_tentativa and estado='processando' and bloqueado_ate>=pg_catalog.now();
 get diagnostics v_alterado = row_count;
 return v_alterado=1;
end $$;
revoke all on function public.mp_teste_finalizar_consulta(text,uuid,text) from public, anon, authenticated;
grant execute on function public.mp_teste_finalizar_consulta(text,uuid,text) to service_role;

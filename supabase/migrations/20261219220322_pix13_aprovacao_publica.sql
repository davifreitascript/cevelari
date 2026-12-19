set local lock_timeout='3s';
alter table public.config_pix_direto add column documentos_13_aprovados_em timestamptz;
do $m$
declare r record; n int:=0;
begin
 update public.config_pix_direto set documentos_13_aprovados_em=now() where id and modo='desativado' and abertura_publica_em is null;
 if not found then raise exception 'Estado de transição inválido'; end if;
 for r in select proname,pg_get_functiondef(oid) as def from pg_proc where pronamespace='public'::regnamespace and prokind='f' and proname in ('pix091_validar_aceite','pix091_formando_aceitou','pix_direto_criar_com_aceite','finalizar_cadastro_formando_com_aceite') loop
  if r.proname='finalizar_cadastro_formando_com_aceite' then
   if strpos(r.def,'PERFORM public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);')=0 then raise exception 'Cadastro inesperado'; end if;
   execute replace(r.def,'PERFORM public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);',$x$
   IF NOT (p_termos IS NOT DISTINCT FROM '1.2' AND p_privacidade IS NOT DISTINCT FROM '1.2' AND p_aceite IS TRUE AND EXISTS (SELECT FROM public.config_pix_direto WHERE id AND modo='desativado' AND abertura_publica_em IS NULL)) THEN
     PERFORM public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);
   END IF;$x$);
  else
   if strpos(r.def,'''1.2''')=0 then raise exception 'Versão inesperada'; end if;
   execute replace(r.def,'''1.2''','''1.3''');
  end if;
  n:=n+1;
 end loop;
 if n<>4 then raise exception 'Assinaturas inesperadas'; end if;
end $m$;
alter table public.config_pix_direto add constraint pix13_aprovacao check(modo<>'producao' or (documentos_13_aprovados_em is not null and abertura_publica_em>=documentos_13_aprovados_em));
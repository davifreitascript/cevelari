-- Teste de integração para projeto com um formando vinculado e um administrador.
-- Cria apenas registros de simulação dentro de transação e executa ROLLBACK.
BEGIN;
DO $test$
DECLARE
 v_owner uuid; v_formando uuid; v_presente uuid; v_admin uuid; v_id uuid:=gen_random_uuid(); v_exp uuid:=gen_random_uuid(); v_tx text;
 v_total numeric; v_hash text:=repeat('a',64); v_created timestamptz;
BEGIN
 SELECT f.auth_user_id,f.id,p.id INTO STRICT v_owner,v_formando,v_presente
 FROM public.formandos f JOIN public.presentes p ON p.formando_id=f.id
 WHERE f.auth_user_id IS NOT NULL AND f.arquivado_em IS NULL LIMIT 1;
 SELECT user_id INTO STRICT v_admin FROM public.administradores LIMIT 1;
 v_tx:=left(replace(v_id::text,'-',''),25);
 v_total:=public.pix_direto_total(v_presente,'teste');
 INSERT INTO public.contribuicoes_pix_direto(id,presente_id,formando_id,presente_titulo,formando_nome,nome_contribuinte,
 valor_centavos,ambiente,txid,recuperacao_hash,chave_id,chave_atualizada_em,chave_snapshot,titular_snapshot,cidade_snapshot)
 VALUES(v_id,v_presente,v_formando,'TESTE ROLLBACK','TESTE','TESTE',1000,'teste',v_tx,v_hash,gen_random_uuid(),now(),'00000000-0000-0000-0000-000000000000','CELEVARI TESTE','TESTE');
 INSERT INTO public.contribuicoes_pix_direto(id,presente_id,formando_id,presente_titulo,formando_nome,nome_contribuinte,
 valor_centavos,ambiente,txid,recuperacao_hash,chave_id,chave_atualizada_em,chave_snapshot,titular_snapshot,cidade_snapshot,criado_em)
 VALUES(v_exp,v_presente,v_formando,'TESTE ROLLBACK','TESTE','TESTE',500,'teste',left(replace(v_exp::text,'-',''),25),v_hash,gen_random_uuid(),now(),'00000000-0000-0000-0000-000000000000','CELEVARI TESTE','TESTE',now()-interval '49 hours');
 IF has_table_privilege('authenticated','public.contribuicoes_pix_direto','UPDATE')
 OR has_table_privilege('authenticated','public.pix_direto_revisoes','INSERT')
 OR has_function_privilege('anon','public.confirmar_pix_direto_assistido(uuid,boolean)','EXECUTE') THEN RAISE EXCEPTION 'Privilégio indevido'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'aal','aal1')::text,true);
 BEGIN
  PERFORM public.confirmar_pix_direto_assistido(v_id,true);
  RAISE EXCEPTION 'Aceitou sem MFA';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'aal','aal2')::text,true);
 BEGIN
  PERFORM public.confirmar_pix_direto_assistido(v_id,false);
  RAISE EXCEPTION 'Aceitou declaração falsa';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.confirmar_recebimento_pix_direto(v_id,v_tx,10000,NULL,true);
  RAISE EXCEPTION 'Aceitou valor errado';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  UPDATE public.contribuicoes_pix_direto SET valor_centavos=10000 WHERE id=v_id;
  RAISE EXCEPTION 'Permitiu alteração do valor';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.pix_direto_total(v_presente,'teste')<>v_total THEN RAISE EXCEPTION 'Pendente somado'; END IF;
 IF public.pix_direto_status_exibicao(v_exp,'aguardando_pagamento',now()-interval '49 hours')<>'prazo_encerrado' THEN RAISE EXCEPTION 'Prazo incorreto'; END IF;
 IF (public.pix_direto_consultar_interno(v_exp,v_hash)->>'status') IS DISTINCT FROM 'prazo_encerrado' OR public.pix_direto_consultar_interno(v_exp,v_hash)->>'chave' IS NOT NULL THEN RAISE EXCEPTION 'Código expirado visível'; END IF;
 IF public.confirmar_pix_direto_assistido(v_id,true) IS DISTINCT FROM true OR public.confirmar_pix_direto_assistido(v_id,true) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Confirmação falhou'; END IF;
 IF public.pix_direto_total(v_presente,'teste')<>v_total+10 THEN RAISE EXCEPTION 'Contabilização incorreta ou duplicada'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.listar_meus_pix_diretos(0) t WHERE t.id=v_id AND t.status='recebido_informado' AND t.valor_centavos=1000) THEN RAISE EXCEPTION 'Histórico incorreto'; END IF;
 IF public.confirmar_pix_direto_assistido(v_exp,true) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Crédito tardio não conciliado'; END IF;
 IF public.pix_direto_total(v_presente,'teste')<>v_total+15 THEN RAISE EXCEPTION 'Total tardio incorreto'; END IF;
 PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('request.jwt.claim.sub'),'aal','aal2')::text,true);
 BEGIN
  PERFORM public.confirmar_pix_direto_assistido(v_id,true);
  RAISE EXCEPTION 'Acesso alheio permitido';
 EXCEPTION WHEN insufficient_privilege OR invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.cancelar_registro_pix_direto_admin(v_id,'Teste de cancelamento',true,'recebido_informado');
  RAISE EXCEPTION 'Cancelamento não administrativo permitido';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',v_admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_admin,'aal','aal2')::text,true);
 BEGIN
  PERFORM public.cancelar_registro_pix_direto_admin(v_id,'Teste de cancelamento',true,'aguardando_pagamento');
  RAISE EXCEPTION 'Revisão de estado desatualizado permitida';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.cancelar_registro_pix_direto_admin(v_id,'Teste de cancelamento',true,'recebido_informado') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Falha na revisão'; END IF;
 IF public.pix_direto_total(v_presente,'teste')<>v_total+5 THEN RAISE EXCEPTION 'Total após revisão incorreto'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.listar_revisoes_pix_direto_admin(0) t WHERE t.id=v_id AND t.status='cancelado' AND t.confirmado_em IS NOT NULL AND t.cancelado_em IS NOT NULL) THEN RAISE EXCEPTION 'Histórico de revisão ausente'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_owner::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'aal','aal2')::text,true);
 BEGIN
  PERFORM public.confirmar_pix_direto_assistido(v_id,true);
  RAISE EXCEPTION 'Registro cancelado reconfirmado';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF NOT EXISTS (SELECT 1 FROM public.contribuicoes_pix_direto WHERE id=v_id AND valor_centavos=1000 AND status='recebido_informado') THEN RAISE EXCEPTION 'Registro histórico alterado'; END IF;
END $test$;
ROLLBACK;
SELECT 'OK — valor fixo, MFA, autorização, idempotência, expiração, revisão e preservação do histórico' AS resultado;

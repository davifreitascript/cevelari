CREATE OR REPLACE FUNCTION public.finalizar_cadastro_formando_com_aceite(p_token_hash text, p_nome text, p_curso text, p_mensagem text, p_foto_url text, p_email text, p_auth_user_id uuid, p_pix_tipo text, p_pix_chave text, p_pix_nome_titular text, p_pix_cidade_titular text, p_termos text, p_privacidade text, p_aceite boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid;
BEGIN
  PERFORM public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);
  v_id:=public.finalizar_cadastro_formando(p_token_hash,p_nome,p_curso,p_mensagem,p_foto_url,p_email,p_auth_user_id,
    p_pix_tipo,p_pix_chave,p_pix_nome_titular,p_pix_cidade_titular);
  INSERT INTO public.aceites_legais_formandos(formando_id,termos_versao,privacidade_versao,maior_de_idade_declarado)
  VALUES(v_id,p_termos,p_privacidade,true);
  RETURN v_id;
END $function$
;
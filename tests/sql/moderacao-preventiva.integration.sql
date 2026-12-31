-- Executar exclusivamente em ambiente isolado após a migração.
begin;
do $$
declare v text;
begin
 foreach v in array array['Davi Freitas','Ana Clara','Engenharia de Software','Formação e amizade'] loop
  perform celevari_access_private.moderacao_texto(v);
 end loop;
 foreach v in array array['PORRA','p o r r a','p0rra','pórrá'] loop
  begin
   perform celevari_access_private.moderacao_texto(v);
   raise exception 'Filtro não bloqueou %',v;
  exception when sqlstate '22023' then
   if sqlerrm <> 'MODERACAO_TEXTO_REJEITADO' then raise; end if;
  end;
 end loop;
 foreach v in array array['usuario_porra123','p0rra123','x_p_o_r_r_a_x'] loop
  begin
   perform celevari_access_private.moderacao_texto(v,true);
   raise exception 'Username não bloqueado';
  exception when sqlstate '22023' then
   if sqlerrm <> 'MODERACAO_TEXTO_REJEITADO' then raise; end if;
  end;
 end loop;
 perform celevari_access_private.moderacao_texto('ana_clara2026',true);
 begin
  perform celevari_access_private.moderacao_verificar_midia(gen_random_uuid(),'perfis-formandos','inexistente.jpg','avatar');
  raise exception 'Mídia sem aprovação foi aceita';
 exception when sqlstate '22023' then
  if sqlerrm <> 'MODERACAO_MIDIA_NAO_APROVADA' then raise; end if;
 end;
 assert not has_function_privilege('authenticated','public.moderacao_decidir_midia(uuid,boolean,uuid)','execute');
 assert not has_function_privilege('anon','public.moderacao_admin_listar()','execute');
 assert not has_table_privilege('authenticated','celevari_access_private.moderacao_midias','select');
end;
$$;
rollback;

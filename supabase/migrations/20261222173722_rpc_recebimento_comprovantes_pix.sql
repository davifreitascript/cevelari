create function public.registrar_comprovante_pix(p_id uuid,p_hash_token text,p_arquivo text,p_sha256 text,p_mime text,p_tamanho integer) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
perform 1 from public.contribuicoes_pix_direto where id=p_id and recuperacao_hash=p_hash_token and status='aguardando_pagamento' for update;
if not found then raise exception 'Contribuicao indisponivel'; end if;
if p_arquivo is null or p_arquivo !~ ('^'||p_id::text||'/[a-f0-9-]{36}\.(pdf|jpg|png)$') then raise exception 'Arquivo invalido'; end if;
insert into celevari_private.pix_comprovantes(contribuicao_id,arquivo,sha256,mime,tamanho) values(p_id,p_arquivo,p_sha256,p_mime,p_tamanho) returning id into v_id;
return v_id;
end; $$;
revoke all on function public.registrar_comprovante_pix(uuid,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.registrar_comprovante_pix(uuid,text,text,text,text,integer) to service_role;

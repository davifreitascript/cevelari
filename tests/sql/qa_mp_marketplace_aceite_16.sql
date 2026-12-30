-- Versão 1.6 específica do novo fluxo em homologação. Não altera o aceite do Pix direto 1.5.
begin;
create table mp_marketplace.aceites_formandos (
 formando_id uuid not null references public.formandos(id),
 termos_versao text not null check(termos_versao='1.6'),
 privacidade_versao text not null check(privacidade_versao='1.6'),
 aceito_em timestamptz not null default clock_timestamp(),
 maior_de_idade_declarado boolean not null check(maior_de_idade_declarado),
 primary key(formando_id,termos_versao,privacidade_versao)
);
create table mp_marketplace.aceites_pagamentos (
 contribuicao_id uuid primary key references mp_marketplace.pagamentos(id),
 termos_versao text not null check(termos_versao='1.6'),
 privacidade_versao text not null check(privacidade_versao='1.6'),
 percentual_comissao numeric(5,2) not null check(percentual_comissao between 3 and 7),
 aceito_em timestamptz not null default clock_timestamp(),
 maior_de_idade_declarado boolean not null check(maior_de_idade_declarado)
);
alter table mp_marketplace.aceites_formandos enable row level security;
alter table mp_marketplace.aceites_pagamentos enable row level security;
revoke all on mp_marketplace.aceites_formandos,mp_marketplace.aceites_pagamentos from public,anon,authenticated;

create function public.mp_marketplace_aceitar(p_termos text,p_privacidade text,p_aceite boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 v_id:=public.pix_direto_meu_formando();
 if p_termos is distinct from '1.6' or p_privacidade is distinct from '1.6' or p_aceite is distinct from true then return false;end if;
 insert into mp_marketplace.aceites_formandos(formando_id,termos_versao,privacidade_versao,maior_de_idade_declarado)
 values(v_id,p_termos,p_privacidade,true) on conflict do nothing;
 return true;
end $$;
create function public.mp_marketplace_aceite_status() returns boolean
language sql security definer set search_path='' stable as $$
 select exists(select 1 from mp_marketplace.aceites_formandos where formando_id=public.pix_direto_meu_formando() and termos_versao='1.6' and privacidade_versao='1.6')
$$;

create or replace function public.mp_marketplace_iniciar_conta(p_hash text,p_verificador text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 v_id:=public.pix_direto_meu_formando();
 if public.consultar_meu_aceite_legal() is distinct from true or public.mp_marketplace_aceite_status() is distinct from true or p_hash !~ '^[0-9a-f]{64}$' or p_verificador !~ '^[A-Za-z0-9_-]{43}$' then return false; end if;
 perform 1 from public.formandos where id=v_id for update;
 if (select count(*) from mp_marketplace.oauth where formando_id=v_id and expira_em>clock_timestamp())>=5 then return false; end if;
 insert into mp_marketplace.oauth(estado_hash,formando_id,usuario_id,sessao_id,verificador)
 values(p_hash,v_id,auth.uid(),(auth.jwt()->>'session_id')::uuid,p_verificador);
 return true;
end $$;
create or replace function public.mp_marketplace_disponibilidade(p_presente uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.presentes p join public.formandos f on f.id=p.formando_id
 join mp_marketplace.conexoes c on c.formando_id=f.id join mp_marketplace.aceites_formandos a on a.formando_id=f.id
 where p.id=p_presente and p.ativo and f.publicado and f.arquivado_em is null
 and a.termos_versao='1.6' and a.privacidade_versao='1.6' and c.ativo and c.pix_disponivel and c.expira_em>now()+interval '15 minutes')
$$;
create function public.mp_marketplace_taxa(p_presente uuid) returns numeric
language sql stable security definer set search_path='' as $$
 select percentual_comissao from mp_marketplace.config where id and public.mp_marketplace_disponibilidade(p_presente)
$$;
create function public.mp_marketplace_reservar_v16(p_id uuid,p_presente uuid,p_hash text,p_nome text,p_valor integer,p_termos text,p_privacidade text,p_aceite boolean,p_percentual numeric)
returns table(vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare taxa numeric; r record;
begin
 if p_termos is distinct from '1.6' or p_privacidade is distinct from '1.6' or p_aceite is distinct from true then return;end if;
 select percentual_comissao into taxa from mp_marketplace.config where id for share;
 if taxa is null or p_percentual is distinct from taxa or not public.mp_marketplace_disponibilidade(p_presente) then return;end if;
 for r in select * from public.mp_marketplace_reservar(p_id,p_presente,p_hash,p_nome,p_valor) loop
  insert into mp_marketplace.aceites_pagamentos(contribuicao_id,termos_versao,privacidade_versao,percentual_comissao,maior_de_idade_declarado)
  values(p_id,p_termos,p_privacidade,taxa,true);
  vendedor_id:=r.vendedor_id;access_token:=r.access_token;comissao_centavos:=r.comissao_centavos;return next;
 end loop;
end $$;
revoke all on function public.mp_marketplace_aceitar(text,text,boolean),public.mp_marketplace_aceite_status() from public,anon,authenticated;
grant execute on function public.mp_marketplace_aceitar(text,text,boolean),public.mp_marketplace_aceite_status() to authenticated;
revoke all on function public.mp_marketplace_taxa(uuid),public.mp_marketplace_reservar_v16(uuid,uuid,text,text,integer,text,text,boolean,numeric) from public,anon,authenticated;
grant execute on function public.mp_marketplace_taxa(uuid),public.mp_marketplace_reservar_v16(uuid,uuid,text,text,integer,text,text,boolean,numeric) to service_role;
revoke execute on function public.mp_marketplace_reservar(uuid,uuid,text,text,integer) from service_role;
commit;

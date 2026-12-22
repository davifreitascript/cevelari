import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const sql=read('supabase/migrations/20261222192129_pix2_declaracao_pagamento_opcional.sql')
test('declaration is unique, private, and never changes contribution status',()=>{
 const part=sql.split('create function public.pix2_informar_pagamento')[1].split('create function public.pix2_listar_declaracoes_admin')[0]
 assert.match(sql,/contribuicao_id uuid primary key/)
 assert.match(sql,/pix2_declaracoes enable row level security/)
 assert.match(part,/recuperacao_hash=p_token_hash for update/)
 assert.match(part,/pix2_integridade_valida/)
 assert.match(part,/legado is false/)
 assert.match(part,/on conflict do nothing/)
 assert.doesNotMatch(part,/update public\.contribuicoes_pix_direto/)
 assert.match(part,/grant execute on function public\.pix2_informar_pagamento\(uuid,text\) to service_role/)
})
test('approval is MFA-only with independent review, bank reference, and existing proof lock',()=>{
 const part=sql.split('create function public.pix2_decidir_declaracao')[1].split('-- Notifications')[0]
 assert.match(part,/is_admin_mfa\(\) is distinct from true/)
 assert.match(part,/p_conferiu is distinct from true/)
 assert.match(part,/pix2_integridade_valida/)
 assert.match(part,/pix_comprovantes c where c.contribuicao_id=d.id/)
 assert.match(part,/referencia_bancaria=v_ref/)
 assert.match(part,/for update/)
 assert.doesNotMatch(sql,/grant execute[^;]*confirmar_(?:pix_direto_assistido|recebimento_pix_direto)/)
})
test('guest declares independently of optional file; receipt workflow retained',()=>{
 const edge=read('supabase/functions/pix-direto/index.ts')
 const guest=read('src/components/InformarPagamentoPix.tsx')
 const proof=read('src/components/EnviarComprovantePix.tsx')
 assert.match(edge,/admin.rpc\('pix2_informar_pagamento'/)
 assert.match(guest,/acao:'informar'/)
 assert.match(guest,/não confirma o recebimento/)
 assert.match(proof,/Anexar comprovante \(opcional\)/)
 assert.match(proof,/enviar-comprovante-pix/)
})

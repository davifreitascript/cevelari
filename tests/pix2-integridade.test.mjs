import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
const sql = readFileSync(new URL('../supabase/migrations/20261222183106_pix2_integridade_transacional.sql', import.meta.url), 'utf8')
test('RFC 4231: HMAC SHA256 reference vector', () => {
  assert.equal(createHmac('sha256', Buffer.alloc(20, 0x0b)).update('Hi There').digest('hex'),
    'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7')
})
test('signatures are atomic, versioned, and restricted', () => {
  assert.match(sql, /after insert on public.contribuicoes_pix_direto/i)
  assert.match(sql, /vault.create_secret\(pg_catalog.encode\(extensions.gen_random_bytes\(32\)/)
  assert.match(sql, /extensions.hmac\(celevari_private.pix2_payload/)
  assert.match(sql, /revoke all on celevari_private.pix2_chaves, celevari_private.pix2_integridade from public, anon, authenticated, service_role/)
})
test('legacy classification preserves records and retry verifies integrity', () => {
  assert.match(sql, /select id,true from public.contribuicoes_pix_direto/)
  assert.match(sql, /if not found then return false/)
  assert.match(sql, /AND celevari_private.pix2_integridade_valida\(d\)/)
  assert.doesNotMatch(sql, /delete from public.contribuicoes_pix_direto/i)
})
test('unique bearer token and blocked legacy RPCs remain enforced', () => {
  assert.match(sql, /create unique index pix2_recuperacao_hash_unico/)
  assert.match(sql, /revoke execute on function public.confirmar_pix_direto_assistido\(uuid,boolean\),public.confirmar_recebimento_pix_direto\(uuid,text,bigint,text,boolean\) from public,anon,authenticated,service_role/)
})

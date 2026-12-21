import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cabecalhosJson, origemPermitida, lerJsonLimitado } from '../supabase/functions/_shared/http-seguro.ts'

const req = (body, headers = {}) => new Request('https://example.test', {
  method: 'POST', body, headers: { 'Content-Type': 'application/json', ...headers },
})

test('JSON limitado valida objeto e rejeita formato, MIME e excesso de bytes', async () => {
  assert.deepEqual(await lerJsonLimitado(req('{"token":"abc"}'), 128), { token: 'abc' })
  for (const body of ['[1]', 'null', '{', 'true']) {
    await assert.rejects(lerJsonLimitado(req(body), 128), { status: 400 })
  }
  await assert.rejects(lerJsonLimitado(req('{}', {'Content-Type':'text/plain'}), 128), { status: 415 })
  await assert.rejects(lerJsonLimitado(req('{"a":"ééé"}'), 12), { status: 413 })
  const stream = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(8)); c.enqueue(new Uint8Array(8)); c.close() } })
  await assert.rejects(lerJsonLimitado(new Request('https://example.test', { method:'POST', body:stream, duplex:'half', headers:{'Content-Type':'application/json'} }), 12), { status:413 })
})
test('CORS restrito às origens existentes e sem cache', () => {
  for (const origin of ['https://celevari.com.br','https://celevari.vercel.app','http://localhost:5173']) {
    const r = req('{}', {origin})
    assert.equal(origemPermitida(r), true)
    assert.equal(cabecalhosJson(r)['Access-Control-Allow-Origin'], origin)
  }
  const r = req('{}', {origin:'https://celevari.com.br.evil.example'})
  assert.equal(origemPermitida(r), false)
  assert.equal(cabecalhosJson(r)['Access-Control-Allow-Origin'], undefined)
  assert.equal(cabecalhosJson(r)['Cache-Control'], 'no-store')
  assert.equal(origemPermitida(req('{}')), true)
})
test('gera convite somente após validação de MFA no banco', () => {
  const s = readFileSync(new URL('../supabase/functions/gerar-link-cadastro/index.ts',import.meta.url),'utf8')
  assert.match(s, /rpc\('is_admin_mfa'\)/)
  assert.ok(s.indexOf("rpc('is_admin_mfa')") < s.indexOf(".insert("))
  assert.match(s, /adminError \|\| ehAdmin !== true/)
})
test('rotas de convite e notificação usam leitor limitado', () => {
  for (const slug of ['validar-link-cadastro','notificar-formandos']) {
    const s=readFileSync(new URL('../supabase/functions/'+slug+'/index.ts',import.meta.url),'utf8')
    assert.match(s,/await lerJsonLimitado\(req,/)
    assert.doesNotMatch(s,/await req\.(text|json)\(/)
  }
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gerarBRCode, formatarCentavos, crc16 } from '../supabase/functions/_shared/brcode-direto.ts'

test('Pix carrega exatamente o valor registrado em centavos e TXID', () => {
  const txid = 'ABC123456789'
  const code = gerarBRCode({ chave: '00000000-0000-0000-0000-000000000000', titular:'CELEVARI TESTE', cidade:'TESTE', valorCentavos:1000, txid })
  assert.equal(formatarCentavos(1000), '10.00')
  assert.ok(code.includes('540510.00'))
  assert.ok(!code.includes('5406100.00'))
  assert.ok(code.includes('0512' + txid))
  assert.equal(code.slice(-4), crc16(code.slice(0,-4)))
})

test('painel do formando não confirma pagamento', () => {
  const src = readFileSync(new URL('../src/components/RecebimentosPixDireto.tsx',import.meta.url),'utf8')
  assert.doesNotMatch(src, /rpc\(['"]confirmar_(pix_direto_assistido|recebimento_pix_direto)['"]/)
  assert.match(src, /não pode confirmar ou alterar pagamentos/)
})

test('upload rejects invalid declared sizes and retains streaming limit', () => {
  const src = readFileSync(new URL('../supabase/functions/enviar-comprovante-pix/index.ts',import.meta.url),'utf8')
  const start = src.indexOf('const declaredLength=')
  const end = src.indexOf('try{',start)
  assert.ok(start >= 0 && end > start)
  const validate = new Function('req','reply',src.slice(start,end)+'\nreturn null;')
  const check = value => validate({headers:{get:()=>value}},status=>status)
  for (const value of ['-1','1.5','abc','1,2','']) assert.equal(check(value),400)
  assert.equal(check('0'),400)
  assert.equal(check('5242881'),413)
  assert.equal(check('999999999999999999999'),413)
  assert.equal(check('5242880'),null)
  assert.equal(check('1'),null)
  assert.equal(check(null),null)
  assert.match(src,/size>5242880/)
})

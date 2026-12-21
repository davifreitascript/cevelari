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

test('confirmação assistida envia apenas id e declaração, sem valor digitado', () => {
  const src = readFileSync(new URL('../src/components/RecebimentosPixDireto.tsx',import.meta.url),'utf8')
  assert.match(src, /rpc\('confirmar_pix_direto_assistido',\{\s*p_id:alvo\.id,p_declaracao:declaracao,\s*\}/)
  assert.doesNotMatch(src, /p_valor_centavos:|p_txid:|setValor\(|setTxid\(/)
  assert.match(src, /disabled=\{!declaracao\}/)
})

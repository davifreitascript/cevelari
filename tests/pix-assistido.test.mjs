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

test('formando consulta mas não confirma ou altera pagamento', () => {
  const src = readFileSync(new URL('../src/components/RecebimentosPixDireto.tsx',import.meta.url),'utf8')
  assert.doesNotMatch(src, /rpc\(['"]confirmar_(pix_direto_assistido|recebimento_pix_direto)['"]/)
  assert.match(src, /não pode confirmar ou alterar pagamentos/)
  const admin = readFileSync(new URL('../src/pages/AdminPagamentos.tsx',import.meta.url),'utf8')
  assert.match(admin, /rpc\('decidir_comprovante_pix'/)
  assert.doesNotMatch(admin,/p_valor_centavos:|p_txid:/)
})

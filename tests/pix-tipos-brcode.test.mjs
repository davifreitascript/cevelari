import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gerarBRCode,crc16} from '../supabase/functions/_shared/brcode-direto.ts'
test('BR Code contém cada tipo de chave fictícia e mantém o valor e o CRC', () => {
 for (const chave of ['12345678909','11222333000181','+5571999999999','qa@example.invalid','00000000-0000-0000-0000-000000000000']) {
  const codigo=gerarBRCode({chave,titular:'QA',cidade:'SALVADOR',valorCentavos:1000,txid:'QA123'})
  assert.ok(codigo.includes(chave));assert.ok(codigo.includes('540510.00'));assert.equal(codigo.slice(-4),crc16(codigo.slice(0,-4)))
 }
})

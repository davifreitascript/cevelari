import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {VERSAO_LEGAL as frontend} from '../src/lib/legal.ts'
import {VERSAO_LEGAL as edge, aceiteValido} from '../supabase/functions/_shared/legal.ts'
test('documentos e Edge usam a mesma versão e exigem o novo aceite', () => {
 assert.equal(frontend,'1.5');assert.equal(edge,frontend)
 assert.equal(aceiteValido('1.5','1.5',true),true)
 assert.equal(aceiteValido('1.3','1.3',true),false)
 assert.equal(aceiteValido('1.5','1.5',false),false)
})
test('política explica exposição possível das chaves pessoais no código', () => {
 const p=readFileSync(new URL('../src/pages/PoliticaDePrivacidade.tsx',import.meta.url),'utf8')
 assert.match(p,/CPF, CNPJ, telefone ou e-mail/)
 assert.match(p,/esse dado poderá ser exposto/)
})

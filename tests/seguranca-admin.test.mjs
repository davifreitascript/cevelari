import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const rota = readFileSync(new URL('../src/components/ProtectedRoute.tsx', import.meta.url), 'utf8')
const migracao = readFileSync(new URL('../supabase/migrations/20261221221914_reforcar_mfa_fotos_formandos.sql', import.meta.url), 'utf8')

test('rota administrativa exige autenticação e segundo fator antes de renderizar o painel', () => {
  for (const trecho of ['if (!session || !isAdmin)', 'if (mfaErro)', 'if (mfaConfigurado && !mfaVerificado)', 'if (!mfaConfigurado)']) {
    assert.ok(rota.includes(trecho))
    assert.ok(rota.indexOf(trecho) < rota.indexOf('return <Outlet'))
  }
  assert.match(rota, /to="\/verificar-2fa"/)
  assert.match(rota, /to="\/configurar-2fa"/)
})
test('MFA protege envio, alteração e exclusão das fotos sem mudar a política pública', () => {
  assert.equal((migracao.match(/ALTER POLICY/g) || []).length, 3)
  assert.equal((migracao.match(/public\.is_admin_mfa\(\)/g) || []).length, 4)
  assert.doesNotMatch(migracao, /Fotos dos formandos podem ser visualizadas/)
})

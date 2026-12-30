import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { contaVerificada, retornoSeguro } from '../src/lib/acessoSite.ts'

test('acesso exige conta real e e-mail confirmado', () => {
  assert.equal(contaVerificada(null), false)
  assert.equal(contaVerificada({ user: { email: 'pessoa@example.com' } }), false)
  assert.equal(contaVerificada({ user: { email: 'pessoa@example.com', email_confirmed_at: '2026-12-30', is_anonymous: true } }), false)
  assert.equal(contaVerificada({ user: { email: 'pessoa@example.com', email_confirmed_at: '2026-12-30', is_anonymous: false } }), true)
})
test('retorno de autenticação aceita apenas páginas internas conhecidas', () => {
  assert.equal(retornoSeguro('/presentes?formando=abc#lista'), '/presentes?formando=abc#lista')
  for (const valor of ['//evil.test','https://evil.test','/admin','/login','/\\evil.test','/foo']) assert.equal(retornoSeguro(valor), null)
})
test('rotas de conteúdo estão dentro da proteção e documentos/cadastro continuam acessíveis', () => {
  const app = readFileSync('src/App.tsx','utf8')
  const inicio = app.indexOf('<Route element={<SiteRoute />}>')
  const fim = app.indexOf('{/* Documentos legais')
  for (const rota of ['/', '/turma', '/formandos', '/galeria', '/presentes', '/conta']) {
    assert.ok(app.slice(inicio,fim).includes('path="' + rota + '"'))
  }
  for (const rota of ['/termos-de-uso','/politica-de-privacidade','/criar-conta','/cadastro-formando/:token']) {
    assert.ok(app.slice(fim).includes('path="' + rota + '"'))
  }
})
test('SQL restringe consultas e mantém operações de pagamento existentes intactas', () => {
  const sql = readFileSync('supabase/production-staging/acesso_site_verificado.sql','utf8')
  assert.match(sql,/REVOKE SELECT ON public.album_site, public.turma_site, public.presentes FROM anon/)
  assert.match(sql,/AS RESTRICTIVE FOR SELECT TO anon, authenticated/)
  assert.match(sql,/FROM PUBLIC, anon/)
  assert.match(sql,/split_part\(p\.imagem_url/)
  assert.match(sql,/split_part\(f\.foto_url/)
  assert.doesNotMatch(sql,/DELETE FROM|TRUNCATE|DROP TABLE/i)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const tela = readFileSync('src/pages/CadastroPublico.tsx', 'utf8')
const rotas = readFileSync('src/App.tsx', 'utf8')
const css = readFileSync('src/pages/Login.css', 'utf8')

test('criação de conta começa com escolha explícita de formando ou visitante', () => {
  assert.match(tela, /escolherTipo = !formando && params\.get\('tipo'\) !== 'visitante'/)
  assert.match(tela, /mostrarEscolha = escolherTipo && !session/)
  assert.match(tela, /mostrarEscolha \? <nav[^>]*aria-label="Tipo de conta"/)
  assert.match(tela, /<Link to="\/cadastro-formando" className="cv-signup-option">/)
  assert.match(tela, /<Link to="\/criar-conta\?tipo=visitante" className="cv-signup-option">/)
  assert.match(tela, /Requer aprovação administrativa/)
  assert.match(tela, /Sem aprovação administrativa/)
})

test('rotas existentes, verificação, convites e aprovação são preservados', () => {
  assert.match(rotas, /path="\/criar-conta" element=\{<CadastroPublico \/>\}/)
  assert.match(rotas, /path="\/cadastro-formando" element=\{<CadastroPublico formando \/>\}/)
  assert.match(rotas, /path="\/cadastro-formando\/:token" element=\{<CadastroFormando \/>\}/)
  assert.match(tela, /session && !contaVerificada\(session\)/)
  assert.match(tela, /useSolicitacaoCadastro\(formando \? usuarioId : null\)/)
  assert.match(tela, /supabase\.rpc\('solicitar_cadastro_formando'/)
  assert.match(tela, /turnstile_token: token, ciencia_privacidade: ciencia/)
  assert.match(tela, /!verificando && !session && !enviado/)
  assert.match(tela, /!mostrarEscolha && !enviando/)
})

test('escolha usa cores do tema, foco visível e coluna única em telas pequenas', () => {
  assert.match(css, /\.cv-signup-option\s*\{[^}]*background: var\(--login-field\)/)
  assert.match(css, /\.cv-login :is\(button,a\):focus-visible/)
  assert.match(css, /\.cv-signup-options\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/)
  assert.match(css, /@media \(width < 48rem\)\s*\{\s*\.cv-signup-choice[\s\S]*?\.cv-signup-options\s*\{ grid-template-columns: minmax\(0, 1fr\)/)
})

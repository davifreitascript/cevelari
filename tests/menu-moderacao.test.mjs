import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const sidebar = read('src/components/PainelSidebar.tsx')

test('menu de moderação agrupa as duas rotas exclusivamente na administração', () => {
  const itens = sidebar.split('const itens = admin')[1].split(': moderador ? [')[0]
  assert.match(itens, /titulo: 'Moderação', rota: '\/admin\/moderacao'/)
  assert.doesNotMatch(itens, /\/admin\/moderadores/)
  assert.match(sidebar, /admin && rota === '\/admin\/moderacao' \?/)
  assert.match(sidebar, /<NavLink to="\/admin\/moderacao" end/)
  assert.match(sidebar, /<NavLink to="\/admin\/moderadores" end/)
  const rotas = read('src/App.tsx')
  const admin = rotas.split('<Route element={<ProtectedRoute />}')[1].split('<Route element={<ModeradorRoute')[0]
  assert.match(admin, /path="\/admin\/moderacao"/)
  assert.match(admin, /path="\/admin\/moderadores"/)
})

test('grupo suporta abertura por rota, acessibilidade e modo compacto', () => {
  assert.match(sidebar, /preferenciaModeracao\?\.caminho === pathname \? preferenciaModeracao\.aberta : rotaModeracaoAtiva/)
  assert.match(sidebar, /aria-expanded=\{!compacto && moderacaoAberta\}/)
  assert.match(sidebar, /hidden=\{compacto \|\| !moderacaoAberta\}/)
  assert.match(sidebar, /aria-controls=\{idModeracao \+ \(desktop \? '-desktop' : '-mobile'\)\}/)
  assert.match(sidebar, /if \(menuCompacto\) \{\s*setRecolhido\(false\)\s*salvarPreferenciaMenu\(false\)/)
  assert.match(read('src/index.css'), /\.cv-sidebar-subgroup-items:not\(\[hidden\]\)/)
})

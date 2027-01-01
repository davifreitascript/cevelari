import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ler = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8')
test('moderador reutiliza a navegação responsiva sem rotas administrativas', () => {
 const sidebar = ler('src/components/PainelSidebar.tsx')
 assert.match(ler('src/components/ModeradorSidebar.tsx'), /<PainelSidebar area="moderador"/)
 const itens = sidebar.split(': moderador ? [')[1].split('] : [')[0]
 assert.match(itens, /\/moderador\/perfil/)
 assert.doesNotMatch(itens, /isFormando|\/formando\//)
 assert.doesNotMatch(itens, /\/admin\//)
 assert.match(sidebar, /showModal\(\)/)
 assert.match(sidebar, /const rotaSeguranca = `\/\$\{area\}\/seguranca`/)
 const moderador = ler('src/App.tsx').split('<Route element={<ModeradorRoute/>}>')[1].split('</Route>')[0]
 assert.match(moderador, /path="\/moderador\/seguranca" element=\{<PainelSeguranca area="moderador"/)
})
test('moderação tem estilos próprios, estado ativo e adaptação mobile', () => {
 for (const p of ['AdminModeracao.tsx','AdminModeradores.tsx']) {
   const src = ler('src/pages/'+p)
   assert.match(src, /import '\.\.\/styles\/moderacao\.css'/)
   assert.match(src, /cv-moderacao/)
   assert.doesNotMatch(src, /cf-botao/)
 }
 const css = ler('src/styles/moderacao.css')
 assert.match(css, /repeat\(2,minmax\(0,1fr\)\)/)
 assert.match(css, /min-height: 44px/)
 assert.match(css, /aria-pressed=true/)
 assert.match(css, /var\(--cv-surface/)
 assert.match(ler('src/pages/AdminModeracao.tsx'), /!moderador&&<form/)
})

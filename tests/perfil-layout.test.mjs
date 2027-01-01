import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('perfil organiza identidade, biografia, informações e seguidores nesta ordem',()=>{
 const card=ler('src/components/CartaoPerfilFormando.tsx')
 const pos=['className="cf-nome"','className="cf-username"','className="cf-bio"','className="cf-metadados"','className="cf-social-slot"'].map(s=>card.indexOf(s))
 assert.ok(pos.every((v,i)=>v>=0&&(i===0||v>pos[i-1])))
 assert.doesNotMatch(card,/CalendarDays|formatarEntradaCelevari|cf-entrada/)
 assert.doesNotMatch(card,/detalhePrivado/)
 assert.match(card,/!compacto && social/)
})
test('metadados flexíveis, edição discreta e ajustes móveis',()=>{
 const css=ler('src/styles/perfil-formando.css')
 assert.match(css,/\.cf-metadados \{[^}]*display:flex[^}]*flex-wrap:wrap/)
 assert.match(css,/\.cf-perfil:not\(\.cf-compacto\) \.cf-botao-editar \{[^}]*background:transparent/)
 assert.match(css,/\.cf-perfil:not\(\.cf-compacto\) \.cf-avatar \{ width:76px/)
 assert.match(ler('src/components/EditorPerfilFormando.tsx'),/className="cf-botao cf-botao-editar" aria-haspopup="dialog"/)
 assert.match(ler('src/pages/PerfilFormando.tsx'),/className="cf-botao cf-botao-principal"><Gift/)
})

test('moldura de perfil circular no desktop, mobile e editor',()=>{
 const css=ler('src/styles/perfil-formando.css')
 assert.match(css,/\.cf-perfil:not\(\.cf-compacto\) \.cf-avatar \{ width:92px; height:92px; margin-top:-46px; border-width:2px; border-radius:50%/)
 assert.match(css,/\.cf-perfil:not\(\.cf-compacto\) \.cf-avatar \{ width:76px; height:76px; margin-top:-38px; border-radius:50%/)
 assert.match(css,/\.cf-editor-avatar \{[^}]*width:88px; height:88px;[^}]*border-radius:50%/)
 assert.match(css,/\.cf-compacto \.cf-avatar \{ width:68px; height:68px;[^}]*border-radius:50%/)
 assert.match(css,/\.cf-editor-avatar \{ width:76px; height:76px; border-radius:50%/)
 assert.match(css,/\.cf-avatar-img \{[^}]*object-fit:cover; object-position:center/)
 assert.match(css,/\.cf-editor-avatar img \{[^}]*object-fit:cover; object-position:center/)
 assert.match(ler('src/styles/central-notificacoes.css'),/\.cv-header-avatar \{[^}]*border-radius:50%/)
})

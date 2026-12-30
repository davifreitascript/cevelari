import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('perfil organiza identidade, biografia, informações e seguidores nesta ordem',()=>{
 const card=ler('src/components/CartaoPerfilFormando.tsx')
 const pos=['className="cf-nome"','className="cf-username"','className="cf-bio"','className="cf-metadados"','className="cf-social-slot"'].map(s=>card.indexOf(s))
 assert.ok(pos.every((v,i)=>v>=0&&(i===0||v>pos[i-1])))
 assert.match(card,/<CalendarDays[^>]*\/> Desde \{entrada\}/)
 assert.match(card,/!compacto && detalhePrivado/)
 assert.match(card,/!compacto && social/)
})
test('metadados flexíveis, edição discreta e ajustes móveis',()=>{
 const css=ler('src/styles/perfil-formando.css')
 assert.match(css,/\.cf-metadados \{[^}]*display:flex[^}]*flex-wrap:wrap/)
 assert.match(css,/\.cf-perfil:not\(\.cf-compacto\) \.cf-botao-editar \{[^}]*background:transparent/)
 assert.match(css,/\.cf-perfil:not\(\.cf-compacto\) \.cf-avatar \{ width:84px/)
 assert.match(ler('src/components/EditorPerfilFormando.tsx'),/className="cf-botao cf-botao-editar" aria-haspopup="dialog"/)
 assert.match(ler('src/pages/PerfilFormando.tsx'),/className="cf-botao cf-botao-principal"><Gift/)
})

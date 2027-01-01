import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ler = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')
const card = ler('src/components/CartaoPerfilFormando.tsx')
const viewer = ler('src/components/VisualizadorMidiaPerfil.tsx')
const css = ler('src/styles/perfil-formando.css')

test('foto e banner disponíveis abrem por botão; placeholders e cards compactos não abrem',()=>{
  assert.match(card,/capa && \(compacto \?/)
  assert.match(card,/avatar \? \(compacto \?/)
  assert.match(card,/aria-haspopup="dialog" aria-label=\{'Ampliar banner de ' \+ nome\} onClick=\{\(\) => setVisualizar\('capa'\)\}/)
  assert.match(card,/aria-haspopup="dialog" aria-label=\{'Ampliar foto de ' \+ nome\} onClick=\{\(\) => setVisualizar\('avatar'\)\}/)
  assert.match(card,/const midia = visualizar === 'avatar' \? avatar : visualizar === 'capa' \? capa : null/)
  assert.match(card,/!compacto && midia && visualizar && <VisualizadorMidiaPerfil/)
  assert.match(card,/fechar=\{\(\) => setVisualizar\(null\)\}/)
})
test('visualizador usa imagem protegida, foco nativo, fechamento por Esc, clique externo ou botão',()=>{
  assert.match(viewer,/createPortal\(<dialog/)
  assert.match(viewer,/elemento.showModal\(\)/)
  assert.match(viewer,/botaoFechar.current\?\.focus/)
  assert.match(viewer,/dialogo.current\?\.close\(\)/)
  assert.match(viewer,/onCancel=\{e => \{ e.preventDefault\(\); encerrar\(\) \}\}/)
  assert.match(viewer,/iniciouFora.current && e.target === e.currentTarget/)
  assert.match(viewer,/onClick=\{encerrar\}/)
  assert.match(viewer,/<ImagemProtegida src=\{src\}/)
  assert.match(viewer,/onUnavailable=\{indisponivel\}/)
  assert.doesNotMatch(viewer,/window.open|<img\b|createSignedUrl/)
  assert.match(css,/html:has\(\.cf-midia-dialog\[open\]\) \{ overflow:hidden;/)
  assert.match(css,/\.cf-midia-imagem \{[^}]*max-height:calc\(100dvh - 120px\); object-fit:contain/)
  assert.match(css,/prefers-reduced-motion:no-preference[\s\S]*?animation:cf-midia-entrada/)
})

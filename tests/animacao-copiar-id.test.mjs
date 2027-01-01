import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const botao = read('src/components/BotaoCopiarId.tsx')
const css = read('src/styles/admin-formandos.css')

test('confirma apenas após copiar com sucesso, sem toast redundante e com retorno automático', () => {
  assert.match(botao, /await navigator.clipboard.writeText\(id\)[\s\S]*?setCopiado\(true\)/)
  assert.match(botao, /duracaoConfirmacao = 2000/)
  assert.match(botao, /window.setTimeout\(\(\) => setCopiado\(false\), duracaoConfirmacao\)/)
  assert.match(botao, /catch \{[\s\S]*?setCopiado\(false\)[\s\S]*?notificar\('erro'/)
  assert.doesNotMatch(botao, /notificar\('sucesso'/)
  assert.match(botao, /if \(pendente.current\) return/)
  assert.match(botao, /return \(\) => \{\s*ativo.current = false\s*window.clearTimeout/)
  assert.match(botao, /if \(!ativo.current\) return/)
})
test('feedback local acessível e animação sem alteração de tamanho do botão', () => {
  assert.match(botao, /data-copied=\{copiado\}/)
  assert.match(botao, /aria-label=\{'Copiar ID de ' \+ nome\}/)
  assert.match(botao, /role="status"/)
  assert.match(botao, /<Copy className="cv-af-copy-normal"/)
  assert.match(botao, /<Check className="cv-af-copy-confirmado"/)
  assert.match(css, /\.cv-af-copy-icons > svg \{ grid-area:1\/1; \}/)
  assert.match(css, /\[data-copied="true"\].*color:var\(--af-green\); background:var\(--af-green-bg\)/)
  assert.match(css, /@media \(prefers-reduced-motion:no-preference\) \{\s*\.cv-admin-formandos \.cv-af-copy \{ transition:/)
})

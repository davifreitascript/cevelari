import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const read = file => readFileSync(file, 'utf8')
function fontes(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(item => {
    const caminho = join(dir, item.name)
    return item.isDirectory() ? fontes(caminho) : /\.(tsx?|jsx?|mjs|html)$/.test(caminho) ? [caminho] : []
  })
}

test('a aplicação não usa caixas de alerta, confirmação ou prompt do navegador', () => {
  for (const arquivo of [...fontes('src'), ...fontes('public'), 'index.html']) {
    assert.doesNotMatch(read(arquivo), /\b(?:alert|confirm|prompt)\s*\(/, arquivo)
  }
})

test('o diálogo é modal acessível, cancela no Escape e não reaproveita decisões de outra sessão', () => {
  const provider = read('src/context/DialogoProvider.tsx')
  assert.match(read('src/main.tsx'), /<DialogoProvider><App\s*\/>/)
  assert.match(provider, /\.showModal\(\)/)
  assert.match(provider, /aria-labelledby=\{tituloId\}/)
  assert.match(provider, /aria-describedby=\{mensagemId\}/)
  assert.match(provider, /onCancel=.*finalizar\(false\)/)
  assert.match(provider, /ref=\{focoInicial\}.*finalizar\(false\)/)
  assert.match(provider, /pendente\.current\) return Promise\.resolve\(false\)/)
  assert.match(provider, /anterior\.resolver\(false\)/)
  assert.match(provider, /resultado && vigente\.current === atual\.escopo/)
  assert.match(read('src/styles/dialogo-padrao.css'), /html\[data-theme="light"\] \.cv-dialogo-padrao/)
})

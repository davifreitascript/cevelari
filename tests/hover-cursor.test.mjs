import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('hover requer dispositivo compatível e controle habilitado; cursor desativado é distinto', () => {
  const css = read('src/index.css')
  assert.match(css, /@custom-variant hover\s*\{\s*@media \(hover: hover\)\s*\{\s*&:hover:where\(:not\(:disabled, \[aria-disabled="true"\]\)\)/)
  assert.match(css, /:where\(button, a\[href\], summary, select,[\s\S]*?cursor: pointer;/)
  assert.match(css, /:is\(:disabled, \[aria-disabled="true"\]\),[\s\S]*?cursor: not-allowed;/)
  assert.match(css, /cursor:col-resize/)
})

test('recebimentos Pix não compartilham classes com o modal público ou campos de cadastro', () => {
  const css = read('src/styles/recebimentos-pix.css')
  const component = read('src/components/RecebimentosPixDireto.tsx')
  assert.doesNotMatch(css, /\.cv-pix-/)
  assert.doesNotMatch(component, /['"]cv-pix-/)
  assert.match(css, /\.cv-receb-pix-button-primary:hover:where\(:not\(:disabled,/)
  assert.match(css, /html\[data-theme="light"\] \.cv-receb-pix-panel/)
})

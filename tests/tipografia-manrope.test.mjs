import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/index.css','utf8')

test('Manrope variável local é a família global e dos títulos', () => {
  assert.match(css, /@font-face\s*\{[\s\S]*?font-family: "Manrope";[\s\S]*?font-weight: 200 800;/)
  assert.match(css, /--font-sans: "Manrope"/)
  assert.match(css, /--font-serif: "Manrope"/)
  assert.match(css, /font-family: var\(--cv-font\);/)
  assert.match(css, /\.cv-marca\s*\{\s*font-family: var\(--cv-font-marca\)/)
  const font = readFileSync('public/fonts/manrope-variable.ttf')
  assert.equal(font.readUInt32BE(0), 0x00010000)
  assert.ok(font.includes(Buffer.from('fvar')))
  assert.match(readFileSync('public/fonts/OFL-Manrope.txt','utf8'), /SIL OPEN FONT LICENSE/i)
  assert.match(readFileSync('index.html','utf8'), /rel="preload" href="\/fonts\/manrope-variable.ttf" as="font"/)
})

test('login, navegação, manutenção, changelog e diálogos seguem a família principal', () => {
  for (const file of ['src/pages/Login.css','src/components/ModalPix.css','src/components/Manutencao.css','src/styles/recebimentos-pix.css','src/pages/Changelog.css']) {
    const content = readFileSync(file,'utf8')
    assert.match(content, /font-family: var\(--cv-font\)/, file)
    assert.doesNotMatch(content, /font-family:\s*(?:Arial|Georgia|system-ui)\b/, file)
  }
})

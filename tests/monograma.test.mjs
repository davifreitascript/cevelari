import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = caminho => readFileSync(new URL('../' + caminho, import.meta.url))
const path = 'M72 30 A25 25 0 1 0 72 70 M68 38 A15 15 0 1 0 68 62'

test('monograma mantém a geometria aprovada em todos os SVGs e no componente', () => {
  for (const arquivo of ['public/favicon.svg', 'public/monograma-claro.svg', 'public/monograma-escuro.svg', 'src/components/MonogramaCelevari.tsx']) {
    assert.ok(ler(arquivo).toString().includes(path))
  }
  const favicon = ler('public/favicon.svg').toString()
  assert.ok(favicon.includes('prefers-color-scheme:dark'))
  assert.ok(ler('index.html').toString().includes('href="/favicon.svg"'))
})

test('imagens PNG para favicon e e-mails estão presentes e têm dimensões válidas', () => {
  for (const [arquivo, largura, altura] of [['favicon.png',96,96],['apple-touch-icon.png',180,180],['monograma-claro.png',120,128],['monograma-escuro.png',120,128]]) {
    const imagem = ler('public/' + arquivo)
    assert.equal(imagem.subarray(0,8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(imagem.readUInt32BE(16), largura)
    assert.equal(imagem.readUInt32BE(20), altura)
  }
})

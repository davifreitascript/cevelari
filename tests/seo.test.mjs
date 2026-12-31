import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, mkdirSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { seoForPath } from '../src/lib/seo.ts'

test('somente a entrada pública e os documentos legais são indexáveis', () => {
  for (const path of ['/', '/termos-de-uso', '/politica-de-privacidade']) {
    const seo = seoForPath(path)
    assert.equal(seo.robots, 'index, follow')
    assert.equal(seo.canonical, 'https://celevari.com.br' + path)
  }
  for (const path of ['/login', '/admin', '/moderador', '/formando/painel', '/formandos', '/formandos/123', '/presentes', '/galeria', '/equipe', '/cadastro-formando/token', '/criar-conta', '/redefinir-senha', '/desconhecida', '/constructor']) {
    const seo = seoForPath(path)
    assert.equal(seo.robots, 'noindex, nofollow', path)
    assert.equal(seo.canonical, null)
    assert.equal(seo.website, null)
  }
  assert.equal(seoForPath('/', true).robots, 'noindex, nofollow')
  assert.equal(seoForPath('/', true).website, null)
  assert.equal(seoForPath('/termos-de-uso', true).robots, 'index, follow')
})

test('WebSite tem nome e URL canônicos somente na entrada pública', () => {
  assert.deepEqual(seoForPath('/').website, {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Celevari',
    url: 'https://celevari.com.br/',
    inLanguage: 'pt-BR',
  })
  assert.equal(seoForPath('/termos-de-uso').website, null)
})

test('HTML pós-build contém metadados rastreáveis e fallback privado sem indexação', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'celevari-seo-'))
  mkdirSync(join(cwd, 'dist'))
  copyFileSync('index.html', join(cwd, 'dist/index.html'))
  execFileSync(process.execPath, [resolve('scripts/build-seo.mjs')], { cwd })
  const read = name => readFileSync(join(cwd, 'dist', name), 'utf8')
  const home = read('index.html')
  assert.match(home, /name="robots" content="index, follow"/)
  assert.match(home, /rel="canonical" href="https:\/\/celevari\.com\.br\/"/)
  assert.match(home, /<h1>Celevari<\/h1>/)
  assert.match(home, /href="\/login\?retorno=%2F"/)
  const json = home.match(/type="application\/ld\+json">([^<]+)<\/script>/)
  assert.deepEqual(JSON.parse(json[1]), seoForPath('/').website)
  const priv = read('private.html')
  assert.match(priv, /name="robots" content="noindex, nofollow"/)
  assert.doesNotMatch(priv, /rel="canonical"|application\/ld\+json|<h1>/)
  for (const path of ['termos-de-uso', 'politica-de-privacidade']) {
    const html = read(path + '.html')
    assert.match(html, /name="robots" content="index, follow"/)
    assert.ok(html.includes('https://celevari.com.br/' + path))
    assert.doesNotMatch(html, /application\/ld\+json/)
  }
  for (const html of [home, priv, read('termos-de-uso.html'), read('politica-de-privacidade.html')]) {
    assert.equal((html.match(/name="robots"/g) ?? []).length, 1)
    assert.equal((html.match(/name="description"/g) ?? []).length, 1)
  }
})

test('Vercel aponta rotas públicas ao HTML específico e demais rotas para fallback noindex', () => {
  const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'))
  assert.deepEqual(rewrites, [
    { source: '/', destination: '/index.html' },
    { source: '/termos-de-uso', destination: '/termos-de-uso.html' },
    { source: '/politica-de-privacidade', destination: '/politica-de-privacidade.html' },
    { source: '/(.*)', destination: '/private.html' },
  ])
  const sitemap = readFileSync('public/sitemap.xml', 'utf8')
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), [
    'https://celevari.com.br/',
    'https://celevari.com.br/termos-de-uso',
    'https://celevari.com.br/politica-de-privacidade',
  ])
  const ico = readFileSync('public/favicon.ico')
  assert.equal(ico.subarray(0, 4).toString('hex'), '00000100')
  assert.equal(ico.readUInt16LE(4), 3)
  const gate = readFileSync('src/components/SiteRoute.tsx', 'utf8')
  assert.match(gate, /if \(!session && pathname === '\/'\) return <AcessoPublico/)
  assert.match(gate, /if \(!id\) return <Navigate/)
  assert.match(gate, /if \(atual\.acesso !== true\) return <AceiteVisitante/)
})

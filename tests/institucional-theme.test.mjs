import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('somente as seis rotas institucionais reutilizam a paleta pública', () => {
  const layout = read('src/components/Layout.tsx')
  const rotas = layout.match(/const rotasInstitucionais = new Set\(\[([\s\S]*?)\]\)/)?.[1]
  assert.ok(rotas)
  assert.deepEqual([...rotas.matchAll(/'([^']+)'/g)].map(m=>m[1]), ['/sobre','/changelog','/como-funciona','/contato','/termos-de-uso','/politica-de-privacidade'])
  assert.match(layout, /isInstitucional \? "min-h-screen cv-institucional-layout"/)
  assert.match(read('src/styles/home-theme.css'), /\.cv-home-access,\s*\.cv-institucional-layout \{/)
  assert.match(read('src/styles/home-theme.css'), /html\[data-theme="light"\] :is\(\.cv-home-layout,\.cv-home-access,\.cv-institucional-layout\)\s*\{\s*--home-bg:#fff;/)
  assert.match(read('src/pages/Changelog.css'), /--ch-bg: var\(--home-bg\)/)
  assert.doesNotMatch(read('src/pages/Changelog.css'), /--ch-bg:\s*#/)
  const css = read('src/styles/institucional-theme.css')
  assert.match(css, /\.cv-institucional-layout \.cv-public-header > header:not\(\.bg-transparent\)\s*\{\s*background: var\(--home-bg\)/)
})

test('páginas institucionais não mantêm fundos e textos fixos legados', () => {
  const files=['src/components/PaginaInstitucional.tsx', ...['Sobre','ComoFunciona','Contato','TermosDeUso','PoliticaDePrivacidade'].map(p=>'src/pages/'+p+'.tsx')]
  for (const file of files) {
    const source = read(file)
    assert.doesNotMatch(source, /\bbg-\[#[a-f0-9]+\]|\bbg-white\b|\btext-\[#[a-f0-9]+\]|\btext-(?:gray|neutral)-\d+|\btext-white\b/i, file)
  }
})

test('textos e controles atingem contraste AA nas superfícies de cada tema', () => {
  const luminancia = hex => {
    const rgb=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
  }
  const contraste = (a,b) => {
    const [menor,maior]=[luminancia(a),luminancia(b)].sort((x,y)=>x-y)
    return (maior+.05)/(menor+.05)
  }
  const tokens = css => Object.fromEntries([...css.matchAll(/--([\w-]+):\s*#([a-f0-9]{6}|[a-f0-9]{3});/g)].map(([,name,hex])=>[name,hex.length===3?[...hex].map(c=>c+c).join(''):hex]))
  const base=read('src/styles/home-theme.css').split('html[data-theme="light"]')
  const inst=read('src/styles/institucional-theme.css').split('html[data-theme="light"]')
  for(const i of [0,1]){
    const t={...tokens(base[i]),...tokens(inst[i])}
    for(const bg of ['home-bg','inst-card']) for(const fg of ['home-ink','home-muted','home-accent']) assert.ok(contraste(t[bg],t[fg])>=4.5,bg+' / '+fg)
    assert.ok(contraste(t['home-accent'],t['inst-button-ink'])>=4.5)
    assert.ok(contraste(t['inst-button-hover'],t['inst-button-ink'])>=4.5)
    assert.ok(contraste(t['inst-error-bg'],t['inst-error'])>=4.5)
  }
})

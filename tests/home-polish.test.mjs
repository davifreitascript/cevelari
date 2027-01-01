import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('página inicial usa somente uma superfície por tema e não altera as páginas internas', () => {
  const css = read('src/styles/home-theme.css')
  assert.match(css,/--home-bg: #171614/)
  assert.match(css,/--home-bg:#fff/)
  assert.match(css,/\.cv-home-layout \.cv-home,\s*\.cv-home-layout \.cv-rodape,\s*\.cv-home-layout \.cv-header-actions/)
  assert.match(css,/\.cv-home-access \.cv-login-intro \{ background:var\(--home-bg\)/)
  assert.match(read('src/components/Layout.tsx'), /isHome \? "min-h-screen cv-home-layout"/)
  assert.match(read('src/components/AcessoPublico.tsx'), /cv-login cv-home-access/)
  assert.match(read('scripts/build-seo.mjs'), /cv-login cv-home-access/)
  assert.doesNotMatch(read('src/pages/Home.tsx'), /bg-\[#(?:f5f1e9|171614)\]/)
})

test('cores do texto e dos ícones da home superam contraste AA em ambos os temas', () => {
  const lum = hex => {
    const v=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    return .2126*v[0]+.7152*v[1]+.0722*v[2]
  }
  const ratio=(a,b)=>{const l=[lum(a),lum(b)].sort((a,b)=>a-b);return(l[1]+.05)/(l[0]+.05)}
  const css=read('src/styles/home-theme.css').replace('--home-bg:#fff;','--home-bg:#ffffff;')
  const themes=[...css.matchAll(/--home-bg:\s*#([a-f0-9]{6});\s*--home-ink:\s*#([a-f0-9]{6});\s*--home-muted:\s*#([a-f0-9]{6});\s*--home-accent:\s*#([a-f0-9]{6});/g)]
  assert.equal(themes.length,2)
  for (const [,bg,...colors] of themes) for (const color of colors) assert.ok(ratio(bg,color)>=4.5, 'contraste insuficiente: '+bg+' / '+color)
})

test('avatar mantém a rota, protege fotos próprias e tem fallback sem foto ou com erro', () => {
  const header=read('src/components/Header.tsx')
  const avatar=read('src/components/AvatarContaHeader.tsx')
  assert.match(header, /<MenuContaHeader[\s\S]*?rotaPainel=\{rotaPainel\}/)
  const provider=read('src/context/AvatarContaProvider.tsx')
  assert.match(provider, /contaVerificada\(session\)/)
  assert.match(provider, /mfaVerificado/)
  assert.match(provider, /identificarSessao\(session\)/)
  assert.match(provider, /rpc\('meu_perfil_admin_id'\)[\s\S]*?typeof pid==='string'[\s\S]*?rpc\('admin_perfil_meu'\)/)
  assert.match(provider, /eq\('formando_id',formando\)/)
  assert.match(provider, /registro\?\.chave===chave/)
  assert.match(provider, /const foto=origem/)
  assert.match(read('src/lib/midiasProtegidas.ts'), /download\(obj.caminho, \{\}, \{cache:'no-store'\}\)/)
  assert.match(avatar, /<ImagemProtegida src=\{foto\}/)
  assert.match(avatar, /useAvatarConta\(\)/)
  assert.doesNotMatch(avatar, /avatar_url|metadata|picture/)
  assert.match(avatar, /!carregada && <UserRound/)

})

test('notificações agrupadas sem cantos internos e botão de geração compacto', () => {
  const css=read('src/styles/admin-management.css')
  const atendimento=read('src/pages/AdminAtendimentos.tsx')
  assert.match(atendimento,/cv-am-notification-grid[\s\S]*?className="cv-metric-cell transition-colors"/)
  assert.match(css,/\.cv-am-notification-grid > button\.cv-metric-cell \{ border-radius:0; \}/)
  assert.match(css,/\.cv-am-header-actions > \.cv-am-generate \{ height:44px; min-height:44px/)
  assert.match(read('src/pages/AdminLinksCadastro.tsx'),/className=\{primary \+ " cv-am-generate"\}/)
  assert.doesNotMatch(read('src/components/PainelSidebar.tsx'),/>Gerenciamento</)
})

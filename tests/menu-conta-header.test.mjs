import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rotaPainelConta } from '../src/lib/rotaPainelConta.ts'
const ler = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')

test('menu encaminha contas para os painéis corretos, mantendo a hierarquia', () => {
  for (const isAdmin of [false,true]) for (const isModerador of [false,true]) for (const isFormando of [false,true]) {
    assert.equal(rotaPainelConta({isAdmin,isModerador,isFormando}), isAdmin ? '/admin' : isModerador ? '/moderador' : isFormando ? '/formando/painel' : '/conta')
  }
})

test('menu público mantém login e avatar oficial e só abre para sessão autenticada', () => {
  const header = ler('src/components/Header.tsx')
  const menu = ler('src/components/MenuContaHeader.tsx')
  assert.match(header,/verificando \? \([\s\S]*?\) : session \? \([\s\S]*?<MenuContaHeader/)
  assert.match(header,/key=\{JSON\.stringify\(\[session\.user\.id, location\.key, rotaPainel\]\)\}/)
  assert.match(header,/<Link to="\/login"/)
  assert.match(menu,/<AvatarContaHeader\s*\/>/)
  assert.match(menu,/<Link to=\{rotaPainel\}[\s\S]*?Acessar painel/)
  assert.match(menu,/await signOut\(\)[\s\S]*?navigate\('\/login', \{ replace: true \}\)/)
  assert.match(menu,/if \(emLogout\.current\) return/)
  assert.match(menu,/catch \{[\s\S]*?toast\('erro',[\s\S]*?setSaindo\(false\)/)
})

test('menu permite teclado, toque externo, foco e respeita tema e movimento reduzido', () => {
  const menu = ler('src/components/MenuContaHeader.tsx')
  const css = ler('src/styles/central-notificacoes.css')
  assert.match(menu,/aria-expanded=\{aberto\} aria-controls=\{id\}/)
  assert.match(menu,/hidden=\{!aberto\}/)
  assert.match(menu,/addEventListener\('pointerdown', fora\)/)
  assert.match(menu,/removeEventListener\('pointerdown', fora\)/)
  assert.match(menu,/e\.key === 'Escape'[\s\S]*?gatilho\.current\?\.focus\(\)/)
  assert.match(menu,/onBlur=/)
  assert.match(css,/\.cv-header-perfil-popover\[hidden\] \{ display:none; \}/)
  assert.match(css,/html\[data-theme="light"\] \.cv-header-perfil-popover/)
  assert.match(css,/prefers-reduced-motion:no-preference[\s\S]*?cv-header-perfil-entrada/)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recuperarCarregamentoPainel } from '../src/lib/recuperarCarregamentoPainel.ts'

function navegador(pathname) {
  const dados = new Map()
  let recargas = 0
  return {
    location: { pathname, reload() { recargas++ } },
    sessionStorage: {
      getItem(key) { return dados.get(key) ?? null },
      setItem(key, value) { dados.set(key, value) },
    },
    get recargas() { return recargas },
  }
}

test('recupera erro de carregamento do painel sem repetir recargas em sequência', () => {
  const nav = navegador('/admin')
  const primeiro = new Event('vite:preloadError', { cancelable: true })
  recuperarCarregamentoPainel(primeiro, nav, 100000)
  assert.equal(nav.recargas, 1)
  assert.equal(primeiro.defaultPrevented, true)

  const repetido = new Event('vite:preloadError', { cancelable: true })
  recuperarCarregamentoPainel(repetido, nav, 110000)
  assert.equal(nav.recargas, 1)
  assert.equal(repetido.defaultPrevented, false)

  const posterior = new Event('vite:preloadError', { cancelable: true })
  recuperarCarregamentoPainel(posterior, nav, 161000)
  assert.equal(nav.recargas, 2)
})

test('também recupera o painel de formando, mas não recarrega outras páginas', () => {
  const formando = navegador('/formando/painel')
  recuperarCarregamentoPainel(new Event('vite:preloadError', { cancelable: true }), formando, 100000)
  assert.equal(formando.recargas, 1)

  const publico = navegador('/cadastro-formando/token')
  const evento = new Event('vite:preloadError', { cancelable: true })
  recuperarCarregamentoPainel(evento, publico, 100000)
  assert.equal(publico.recargas, 0)
  assert.equal(evento.defaultPrevented, false)
})

test('deixa a falha ser exibida quando não pode limitar as tentativas', () => {
  const nav = navegador('/admin/formandos')
  nav.sessionStorage.setItem = () => { throw new Error('bloqueado') }
  const evento = new Event('vite:preloadError', { cancelable: true })
  recuperarCarregamentoPainel(evento, nav, 100000)
  assert.equal(nav.recargas, 0)
  assert.equal(evento.defaultPrevented, false)
})

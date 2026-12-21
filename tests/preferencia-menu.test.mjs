import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lerPreferenciaMenu, salvarPreferenciaMenu } from '../src/lib/preferenciaMenu.ts'

test('preferência do menu persiste e suporta armazenamento bloqueado', () => {
  const descritor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const valores = new Map()
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: chave => valores.get(chave) ?? null,
      setItem: (chave, valor) => valores.set(chave, valor),
    } })
    assert.equal(lerPreferenciaMenu(), false)
    salvarPreferenciaMenu(true)
    assert.equal(valores.get('celevari.painel.menu-recolhido'), '1')
    assert.equal(lerPreferenciaMenu(), true)
    salvarPreferenciaMenu(false)
    assert.equal(lerPreferenciaMenu(), false)
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('storage blocked') } })
    salvarPreferenciaMenu(true)
    assert.equal(lerPreferenciaMenu(), true)
    salvarPreferenciaMenu(false)
    assert.equal(lerPreferenciaMenu(), false)
  } finally {
    if (descritor) Object.defineProperty(globalThis, 'localStorage', descritor)
    else delete globalThis.localStorage
  }
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CHAVE_PRIVACIDADE } from '../src/lib/privacidadePreferencias.ts'
import { lerPreferenciaMenu, salvarPreferenciaMenu } from '../src/lib/preferenciaMenu.ts'

test('preferência do menu persiste e suporta armazenamento bloqueado', () => {
  const descritor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const valores = new Map([[CHAVE_PRIVACIDADE, JSON.stringify({versao:1, personalizacao:true, atualizadoEm:Date.now()})]])
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: chave => valores.get(chave) ?? null,
      setItem: (chave, valor) => valores.set(chave, valor),
      removeItem: chave => valores.delete(chave),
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

test('largura do menu respeita limites, encaixe e controle pelo teclado', async () => {
  const { limitarLarguraArraste, finalizarLargura, ajustarLarguraTeclado } = await import('../src/lib/preferenciaMenu.ts')
  assert.equal(limitarLarguraArraste(-100), 76)
  assert.equal(limitarLarguraArraste(999), 360)
  assert.equal(limitarLarguraArraste(NaN), 256)
  assert.equal(finalizarLargura(149), 76)
  assert.equal(finalizarLargura(150), 224)
  assert.equal(finalizarLargura(300), 300)
  assert.equal(ajustarLarguraTeclado(76, 'ArrowRight'), 224)
  assert.equal(ajustarLarguraTeclado(224, 'ArrowLeft'), 76)
  assert.equal(ajustarLarguraTeclado(320, 'ArrowRight'), 336)
  assert.equal(ajustarLarguraTeclado(320, 'Home'), 76)
  assert.equal(ajustarLarguraTeclado(76, 'End'), 360)
})

test('largura expandida persiste separadamente do estado recolhido', async () => {
  const { lerPreferenciaLargura, salvarPreferenciaLargura } = await import('../src/lib/preferenciaMenu.ts')
  const descritor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const valores = new Map([[CHAVE_PRIVACIDADE, JSON.stringify({versao:1, personalizacao:true, atualizadoEm:Date.now()})]])
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: chave => valores.get(chave) ?? null,
      setItem: (chave, valor) => valores.set(chave, valor),
      removeItem: chave => valores.delete(chave),
    } })
    assert.equal(lerPreferenciaLargura(), 256)
    salvarPreferenciaLargura(310)
    salvarPreferenciaMenu(true)
    assert.equal(lerPreferenciaLargura(), 310)
    assert.equal(lerPreferenciaMenu(), true)
    valores.set('celevari.painel.menu-largura', 'invalid')
    assert.equal(lerPreferenciaLargura(), 310)
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('storage blocked') } })
    salvarPreferenciaLargura(280)
    assert.equal(lerPreferenciaLargura(), 280)
    salvarPreferenciaMenu(false)
  } finally {
    if (descritor) Object.defineProperty(globalThis, 'localStorage', descritor)
    else delete globalThis.localStorage
  }
})

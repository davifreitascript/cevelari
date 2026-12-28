import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'

test('restaura o botão do Google ao voltar pelo histórico', async () => {
  const windowMock = new EventTarget()
  globalThis.window = windowMock
  let value = false
  let cleanup
  globalThis.useState = initial => {
    value = initial
    return [value, next => { value = next }]
  }
  globalThis.useEffect = effect => { cleanup = effect() }
  const source = await readFile(new URL('../src/hooks/useGoogleLoginLoading.ts', import.meta.url), 'utf8')
  const code = stripTypeScriptTypes(source.replace("import { useEffect, useState } from 'react'", ''), { mode: 'strip' })
  const { useGoogleLoginLoading } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  const [, setLoading] = useGoogleLoginLoading()

  setLoading(true)
  const normal = new Event('pageshow')
  Object.defineProperty(normal, 'persisted', { value: false })
  windowMock.dispatchEvent(normal)
  assert.equal(value, true)

  const restored = new Event('pageshow')
  Object.defineProperty(restored, 'persisted', { value: true })
  windowMock.dispatchEvent(restored)
  assert.equal(value, false)

  cleanup()
  setLoading(true)
  windowMock.dispatchEvent(restored)
  assert.equal(value, true)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { adicionarToast, duracaoToast, limiteToasts } from '../src/lib/notificacoesFlutuantes.ts'

const msg = (id, mensagem = 'Salvo', tipo = 'sucesso') => ({ id, tipo, mensagem })

test('toasts mantêm até três avisos sem duplicatas e renovam uma ação repetida', () => {
  const original = [msg(1), msg(2, 'Copiado')]
  assert.deepEqual(adicionarToast(original, msg(3)), [msg(2, 'Copiado'), msg(3)])
  assert.equal(original.length, 2)
  const lista = [msg(1), msg(2, 'Copiado'), msg(3, 'Enviado')]
  assert.deepEqual(adicionarToast(lista, msg(4, 'Nova')), [...lista.slice(1), msg(4, 'Nova')])
  assert.equal(limiteToasts, 3)
  assert.equal(adicionarToast([msg(1)], msg(2, 'Salvo', 'erro')).length, 2)
})

test('avisos e erros recebem mais tempo de leitura que confirmações', () => {
  assert.ok(duracaoToast.erro > duracaoToast.sucesso)
  assert.ok(duracaoToast.aviso > duracaoToast.info)
})

test('provedor isola rota e identidade, permite dispensar e pausa com foco ou mouse', () => {
  const source = readFileSync(new URL('../src/context/ToastProvider.tsx', import.meta.url), 'utf8')
  assert.match(source, /session\?\.user\.id/)
  assert.match(source, /vigente\.current !== escopo/)
  assert.match(source, /estado\.escopo === escopo \? estado\.lista : \[\]/)
  assert.match(source, /if \(mouse \|\| foco\) return/)
  assert.match(source, /clearTimeout\(timer\)/)
  assert.match(source, /aria-label="Dispensar notificação"/)
  assert.match(source, /role="alert"/)
  assert.match(source, /role="status"/)
  const css = readFileSync(new URL('../src/styles/toasts.css', import.meta.url), 'utf8')
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.match(css, /data-theme="light"/)
  assert.match(css, /pointer-events: none/)
})

test('toasts não substituem mensagens de segurança, Pix e resultado incerto de e-mail', () => {
  const pix = readFileSync(new URL('../src/pages/FormandoPix.tsx', import.meta.url), 'utf8')
  const email = readFileSync(new URL('../src/pages/AdminNotificacoes.tsx', import.meta.url), 'utf8')
  const presentes = readFileSync(new URL('../src/pages/FormandoPresentes.tsx', import.meta.url), 'utf8')
  assert.match(pix, /\{erro && <p role="alert"/)
  assert.match(email, /setFeedback\(\x60Estado:/)
  assert.match(email, /Liberar novo envio/)
  assert.match(presentes, /setAviso\('Não foi possível confirmar a gravação/)
  assert.match(presentes, /notificar\('sucesso', 'Presente salvo\.'\)/)
})

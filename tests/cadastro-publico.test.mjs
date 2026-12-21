import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'

const fonte = readFileSync(new URL('../supabase/functions/iniciar-cadastro-publico/index.ts', import.meta.url), 'utf8')
const codigo = stripTypeScriptTypes(fonte.replace(/^import .*;\n/, ''))

function preparar({ origemCaptcha = 'celevari.com.br', duplicada = false, renovada = true, erroConvite = null, espera = 0, erroLimite = null } = {}) {
  let handler
  const chamadas = { convites: [], renovacoes: [], consultas: [], limites: 0, conviteErro: erroConvite }
  const cliente = {
    rpc(nome) {
      assert.equal(nome, "reservar_limite_cadastro_publico")
      chamadas.limites++
      return { data: espera, error: erroLimite }
    },
    from(tabela) {
      chamadas.consultas.push(tabela)
      let operacao = ''
      const filtros = []
      const query = {
        select() { return this },
        limit() { return this },
        eq(...a) { filtros.push(['eq', ...a]); return this },
        is(...a) { filtros.push(['is', ...a]); return this },
        lt(...a) { filtros.push(['lt', ...a]); return this },
        insert() { operacao = 'insert'; return this },
        update(dados) { operacao = 'update'; if ('criado_em' in dados) chamadas.renovacoes.push(filtros); return this },
        delete() { operacao = 'delete'; return this },
        single() { return duplicada ? { data: null, error: { code: '23505' } } : { data: { id: 'reserva' }, error: null } },
        maybeSingle() {
          return tabela === 'formandos' ? { data: null, error: null } :
            operacao === 'update' && renovada ? { data: { id: 'reserva' }, error: null } : { data: null, error: null }
        },
        then(ok) { return Promise.resolve({ data: null, error: null }).then(ok) },
      }
      return query
    },
    auth: { admin: { inviteUserByEmail(email, options) {
      chamadas.convites.push({ email, ...options })
      return { data: { user: erroConvite ? null : { id: 'usuario' } }, error: erroConvite }
    } } },
  }
  runInNewContext(codigo, {
    Deno: { serve: fn => { handler = fn }, env: { get: () => 'mock' } },
    createClient: () => cliente,
    fetch: async () => Response.json({ success: true, hostname: origemCaptcha, action: 'cadastro-publico' }),
    URL, Response, TextDecoder, AbortSignal, console,
  })
  const enviar = (origin, method = 'POST') => handler(new Request('https://backend.example', {
    method, headers: { origin },
    ...(method === 'POST' ? { body: JSON.stringify({ email: 'aluno@example.com', turnstile_token: 'teste', ciencia_privacidade: true }) } : {}),
  }))
  return { enviar, chamadas }
}

test('domínios próprios e legado aceitam preflight, origens externas são rejeitadas', async () => {
  const { enviar } = preparar()
  for (const origin of ['https://celevari.com.br', 'https://celevari.vercel.app']) {
    const resposta = await enviar(origin, 'OPTIONS')
    assert.equal(resposta.status, 204)
    assert.equal(resposta.headers.get('access-control-allow-origin'), origin)
  }
  assert.equal((await enviar('https://celevari.com.br.example', 'OPTIONS')).status, 403)
})

test('o hostname da verificação deve corresponder à origem do cadastro', async () => {
  const { enviar, chamadas } = preparar({ origemCaptcha: 'celevari.vercel.app' })
  assert.equal((await enviar('https://celevari.com.br')).status, 400)
  assert.equal(chamadas.convites.length, 0)
  assert.equal((await enviar('https://celevari.vercel.app')).status, 200)
  assert.equal(chamadas.convites[0].redirectTo, 'https://celevari.vercel.app/definir-senha')
})

test('reserva antiga é reutilizada de forma condicional apenas quando incompleta', async () => {
  const { enviar, chamadas } = preparar({ duplicada: true })
  assert.equal((await enviar('https://celevari.com.br')).status, 200)
  assert.equal(chamadas.convites[0].redirectTo, 'https://celevari.com.br/definir-senha')
  const filtros = chamadas.renovacoes[0]
  for (const coluna of ['auth_user_id', 'formando_id', 'solicitado_em', 'aceite_em']) {
    assert.ok(filtros.some(f => f[0] === 'is' && f[1] === coluna && f[2] === null))
  }
  assert.ok(filtros.some(f => f[0] === 'eq' && f[1] === 'status' && f[2] === 'aguardando_confirmacao'))
  assert.ok(filtros.some(f => f[0] === 'lt' && f[1] === 'criado_em'))
})

test('reserva recente ou vinculada não dispara convite e duplicidade não revela conta', async () => {
  const bloqueada = preparar({ duplicada: true, renovada: false })
  const resposta = await bloqueada.enviar('https://celevari.com.br')
  assert.equal(bloqueada.chamadas.convites.length, 0)
  const existente = preparar({ erroConvite: { code: 'email_exists' } })
  const outraResposta = await existente.enviar('https://celevari.com.br')
  assert.equal(resposta.status, 200)
  assert.equal(outraResposta.status, 200)
  assert.deepEqual(await resposta.json(), await outraResposta.json())
})

test('limite global retorna 429 com prazo e não consulta ou envia convite', async () => {
  const { enviar, chamadas } = preparar({ espera: 75 })
  const resposta = await enviar('https://celevari.com.br')
  assert.equal(resposta.status, 429)
  assert.equal(resposta.headers.get('Retry-After'), '75')
  assert.equal(chamadas.limites, 1)
  assert.equal(chamadas.consultas.length, 0)
  assert.equal(chamadas.convites.length, 0)
})
test('falha do controle de abuso bloqueia envio e CAPTCHA inválido não consome orçamento', async () => {
  for (const opcoes of [{ erroLimite: { code: '500' } }, { espera: null }, { espera: -1 }]) {
    const { enviar, chamadas } = preparar(opcoes)
    assert.equal((await enviar('https://celevari.com.br')).status, 503)
    assert.equal(chamadas.consultas.length, 0)
    assert.equal(chamadas.convites.length, 0)
  }
  const { enviar, chamadas } = preparar({ origemCaptcha: 'invalid.example' })
  assert.equal((await enviar('https://celevari.com.br')).status, 400)
  assert.equal(chamadas.limites, 0)
})

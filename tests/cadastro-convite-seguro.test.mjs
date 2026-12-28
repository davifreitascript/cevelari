import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'

const source = await readFile(new URL('../supabase/functions/finalizar-cadastro-formando-pix/index.ts', import.meta.url), 'utf8')
const compiled = stripTypeScriptTypes(source.replace(/import .*?;\n/g, ''), { mode: 'strip' })
globalThis.Deno = { env: { get: () => 'mock' }, serve: fn => { globalThis.handler = fn } }
globalThis.aceiteValido = (t, p, a) => t === '1.5' && p === '1.5' && a === true
globalThis.createClient = () => globalThis.testClient
await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))

function makeClient(options = {}) {
  const events = []
  const client = {
    events,
    from(table) {
      const chain = {
        select() { return chain }, eq() { return chain }, is() { return chain },
        gt() { return chain }, ilike() { return chain }, limit() { return chain },
        async maybeSingle() { return { data: table === 'links_cadastro_formandos' ? {id:'link'} : options.duplicate ? {id:'existing'} : null, error: null } },
      }
      return chain
    },
    storage: { from() { return {
      async upload() { events.push('upload'); return {error: null} },
      async remove() { events.push('remove-photo'); return {error: null} },
      getPublicUrl() { return { data: { publicUrl:'https://example.invalid/test.png' } } },
    } } },
    auth: { admin: {
      async createUser() { events.push('create-user'); return options.authFail ? {data:{user:null},error:{}} : {data:{user:{id:'auth-1'}},error:null} },
      async deleteUser() { events.push('delete-user'); return {error:null} },
      async inviteUserByEmail() { events.push('send-invite'); return options.inviteFail ? {data:{user:null},error:{code:'test_error'}} : {data:{user:{id:'auth-1'}},error:null} },
    } },
    async rpc(name) {
      events.push(name)
      if (name === 'reservar_convite_cadastro') return {data:true,error:null}
      if (name === 'liberar_convite_cadastro') return {data:true,error:null}
      if (name === 'finalizar_cadastro_formando_com_aceite') return options.dbFail ? {data:null,error:{code:'23505',message:'idx_formandos_email'}} : {data:'formando-1',error:null}
      throw Error('Unexpected RPC')
    },
  }
  return client
}

async function request(client) {
  globalThis.testClient = client
  const form = new FormData()
  const fields = { token:'a'.repeat(64),nome:'Teste',curso:'Curso',mensagem:'',email:'teste@example.invalid',pix_tipo:'email',pix_chave:'teste@example.invalid',pix_nome_titular:'TESTE',pix_cidade_titular:'SALVADOR',termos_versao:'1.5',privacidade_versao:'1.5',aceite_legal:'true' }
  for (const [k,v] of Object.entries(fields)) form.append(k,v)
  form.append('foto', new File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')], 'teste.png', {type:'image/png'}))
  const res = await globalThis.handler(new Request('https://example.invalid', {method:'POST',headers:{origin:'https://celevari.com.br'},body:form}))
  return {status:res.status,body:await res.json(),events:client.events}
}

test('não envia convite quando o cadastro falha no banco', async () => {
  const r = await request(makeClient({dbFail:true}))
  assert.equal(r.status,409)
  assert.ok(r.events.includes('delete-user'))
  assert.ok(r.events.includes('remove-photo'))
  assert.ok(!r.events.includes('send-invite'))
})

test('envia convite somente depois de concluir o cadastro', async () => {
  const r = await request(makeClient())
  assert.equal(r.status,200)
  assert.equal(r.body.convite_enviado,true)
  assert.ok(r.events.indexOf('finalizar_cadastro_formando_com_aceite') < r.events.indexOf('send-invite'))
})

test('falha de envio preserva cadastro e informa pendência', async () => {
  const r = await request(makeClient({inviteFail:true}))
  assert.equal(r.status,200)
  assert.equal(r.body.sucesso,true)
  assert.equal(r.body.convite_enviado,false)
  assert.ok(!r.events.includes('delete-user'))
  assert.ok(!r.events.includes('remove-photo'))
})

test('e-mail duplicado é recusado sem upload ou convite', async () => {
  const r = await request(makeClient({duplicate:true}))
  assert.equal(r.status,409)
  assert.ok(!r.events.includes('upload'))
  assert.ok(!r.events.includes('create-user'))
  assert.ok(!r.events.includes('send-invite'))
  assert.ok(r.events.includes('liberar_convite_cadastro'))
})

test('falha ambígua de criação mantém reserva e não envia convite', async () => {
  const r = await request(makeClient({authFail:true}))
  assert.equal(r.status,503)
  assert.ok(!r.events.includes('send-invite'))
  assert.ok(!r.events.includes('liberar_convite_cadastro'))
})

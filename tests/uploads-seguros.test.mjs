import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

const source = readFileSync('supabase/functions/upload-imagem-seguro/index.ts', 'utf8')
const script = stripTypeScriptTypes(source.replace(/^import.*?;\n/, ''), { mode: 'strip' })

function fixture({ user = { id: 'test-user' }, admin = false, formando = null, mfa = false, registro = 'registro-teste', revisao = null, copiaFalha = false, existente = null, decisao = true, moderador = false, perfilEquipe = '99100000-0000-4000-8000-000000000001', alvoPermitido = true, inicial = null, imagemGoogle = null, falhaGoogle = false } = {}) {
  let handler
  const uploads = []
  const calls = []
  const removals = []
  const downloads = []
  const externas = []
  const fakeClient = {
    auth: { getUser: async (token) => {
      calls.push(['token', token])
      return { data: { user }, error: null }
    } },
    rpc: (name, args) => { calls.push([name, args]); if(name==='moderacao_dados_midia')return {maybeSingle:async()=>({data:revisao,error:null})}; return Promise.resolve({ data: ({ meu_formando_id: formando, meu_perfil_admin_id: perfilEquipe, is_formando_mfa: mfa, is_admin_mfa: admin, equipe_mfa: admin || moderador, moderacao_revisor_midia: alvoPermitido, moderacao_registrar_midia: registro, moderacao_decidir_midia: decisao, avatar_google_reservar: inicial, avatar_google_registrar: registro })[name], error: null }) },
    storage: { from: (bucket) => ({
      upload: async (path, bytes, options) => { uploads.push({ bucket, path, size: bytes.length ?? bytes.size, options }); return { error: copiaFalha ? {message:'conflito'} : null } },
      download:async (path)=>{downloads.push({bucket,path});const data=bucket==='moderacao-perfis'?new Blob([png],{type:'image/png'}):existente;return {data,error:data?null:{message:'ausente'}}},
      remove: async (paths) => { removals.push({bucket,paths}); return {error:null} },
      getPublicUrl: (path) => ({ data: { publicUrl: 'https://project.supabase.co/storage/v1/object/public/' + bucket + '/' + path } }),
    }) },
  }
  vm.runInNewContext(script, {
    Deno: { serve: (fn) => { handler = fn }, env: { get: () => 'fixture' } },
    createClient: () => fakeClient, Response, URL, Uint8Array, DataView, TextDecoder, AbortSignal,
    fetch: async (url,options)=>{externas.push({url:url.href,options});if(falhaGoogle)throw new Error("redirect");return imagemGoogle??new Response(png,{headers:{"content-type":"image/png"}})},
    crypto: { randomUUID: () => '12345678-1234-4321-8123-123456789abc', subtle: crypto.subtle },
  })
  return { uploads, calls, removals, downloads, externas, send: (bucket, body, mime = 'image/png', options = {}) => handler(new Request(
    'https://project.supabase.co/functions/v1/upload-imagem-seguro?bucket=' + bucket,
    { method: 'POST', headers: { origin: 'https://celevari.com.br', authorization: 'Bearer test-token', 'content-type': mime, ...options }, body },
  )) }
}

// Imagens sintéticas de 8x8 pixels, geradas em JPEG, PNG e WebP.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAAIGNIUk0AAHomAACAhAAA+gAAAIDoAAB1MAAA6mAAADqYAAAXcJy6UTwAAAAGUExURbGLRf///x6zdoEAAAABYktHRAH/Ai3eAAAAB3RJTUUH6gwWEQ01NXAELwAAAAtJREFUCNdjYEAFAAAQAAGhxSHBAAAAJXRFWHRkYXRlOmNyZWF0ZQAyMDI2LTEyLTIyVDE3OjEzOjUzKzAwOjAwj+8jdQAAACV0RVh0ZGF0ZTptb2RpZnkAMjAyNi0xMi0yMlQxNzoxMzo1MyswMDowMP6ym8kAAAAodEVYdGRhdGU6dGltZXN0YW1wADIwMjYtMTItMjJUMTc6MTM6NTMrMDA6MDCpp7oWAAAAAElFTkSuQmCC', 'base64')
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAIAAgDAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAABv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAH/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AShIhv//Z', 'base64')
const webp = Buffer.from('UklGRjYAAABXRUJQVlA4ICoAAACQAQCdASoIAAgAAgA0JaACdLoAA5gA/tju/+LQ8FfJTc1+1KIKStgAAAA=', 'base64')

test('envio de formando e álbum exige administração verificada e preserva privacidade do álbum', async () => {
  const f = fixture({ admin: true })
  const perfil = await f.send('formandos', png)
  assert.equal(perfil.status, 201)
  assert.match((await perfil.json()).publicUrl, /\/formandos\//)
  const album = await f.send('album-turma', jpeg, 'image/jpeg')
  assert.equal(album.status, 201)
  assert.equal((await album.json()).publicUrl, null)
  assert.equal(f.uploads[1].options.cacheControl, '0')
  assert.equal(f.uploads[0].options.upsert, false)
  assert.deepEqual(f.calls[0], ['token', 'test-token'])
})

test('formando com sessão autorizada usa a própria pasta calculada pelo servidor', async () => {
  const f = fixture({ formando: 'f123', mfa: true })
  const r = await f.send('presentes', png)
  assert.equal(r.status, 201)
  assert.match((await r.json()).path, /^f123\//)
  assert.equal((await f.send('formandos', png)).status, 403)
  assert.equal((await f.send('album-turma', jpeg, 'image/jpeg')).status, 403)
  assert.equal((await f.send('presentes', webp, 'image/webp')).status, 201)
  assert.equal(f.uploads.length, 2)
})

test('sem MFA/permissão, sem usuário, destino desconhecido, origem errada e arquivos falsos são bloqueados', async () => {
  const bad = fixture({ formando: 'f123', mfa: false })
  assert.equal((await bad.send('presentes', png)).status, 403)
  assert.equal((await fixture({ user: null }).send('formandos', png)).status, 401)
  const f = fixture({ admin: true })
  assert.equal((await f.send('outro', png)).status, 400)
  assert.equal((await f.send('formandos', png, 'image/png', { origin: 'https://example.invalid' })).status, 403)
  assert.equal((await f.send('formandos', Buffer.from('texto'), 'image/png')).status, 400)
  assert.equal((await f.send('formandos', png, 'text/html')).status, 415)
  assert.equal((await f.send('album-turma', png)).status, 415)
  assert.equal((await f.send('formandos', Buffer.alloc(5242881))).status, 413)
  assert.equal(f.uploads.length, 0)
})

test('nenhum código do frontend envia diretamente ao Storage', () => {
  function files(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)])
  }
  for (const file of files('src').filter(file => /\.[jt]sx?$/.test(file))) {
    const code = readFileSync(file, 'utf8')
    assert.doesNotMatch(code, /\.(upload|uploadToSignedUrl|createSignedUploadUrl)\s*\(/, file)
  }
})

test('a migração bloqueia inserções e atualizações do navegador, preservando leitura e exclusão', () => {
  const sql = readFileSync('supabase/migrations/20261222171857_bloquear_upload_direto_imagens.sql', 'utf8')
  assert.match(sql, /AS RESTRICTIVE FOR INSERT TO anon, authenticated/i)
  assert.match(sql, /AS RESTRICTIVE FOR UPDATE TO anon, authenticated/i)
  assert.equal((sql.match(/bucket_id NOT IN \('formandos', 'presentes', 'album-turma'\)/g) || []).length, 3)
  assert.doesNotMatch(sql, /FOR (SELECT|DELETE)/i)
})

test('foto de perfil vai somente para quarentena; não retorna URL pública',async()=>{
 const f=fixture({formando:'f123',mfa:true})
 const r=await f.send('perfis-formandos&destino=avatar',png)
 assert.equal(r.status,202)
 assert.equal((await r.json()).publicUrl,null)
 assert.equal(f.uploads.length,1)
 assert.equal(f.uploads[0].bucket,'moderacao-perfis')
 assert.match(f.uploads[0].path,/^perfis-formandos\/f123\//)
 assert.equal(f.calls.find(c=>c[0]==='moderacao_registrar_midia')[1].p_destino,'avatar')
 assert.equal((await f.send('perfis-formandos',png)).status,400)
 assert.equal((await fixture({formando:'f123',mfa:false}).send('perfis-formandos&destino=avatar',png)).status,403)
})
test('falha de registro da quarentena não libera a imagem e tenta limpar órfão',async()=>{
 const f=fixture({formando:'f123',mfa:true,registro:null})
 assert.equal((await f.send('perfis-formandos&destino=capa',png)).status,409)
 assert.equal(f.removals.length,1)
 assert.equal(f.removals[0].bucket,'moderacao-perfis')
})

const itemRevisao={bucket:'perfis-formandos',caminho:'f123/12345678-1234-4321-8123-123456789abc.png',estado:'pendente'}
const idRevisao='12345678-1234-4321-8123-123456789abc'
const decidir=(f,aprovar)=>f.send('perfis-formandos&acao=decidir-moderacao',JSON.stringify({id:idRevisao,aprovar}),'application/json')
test('aprovação de imagem exige MFA administrativo e copia antes de registrar decisão',async()=>{
 const sem=fixture({admin:false,revisao:itemRevisao})
 assert.equal((await decidir(sem,true)).status,403)
 assert.equal(sem.downloads.length,0)
 assert.equal(sem.calls.some(c=>c[0]==='moderacao_dados_midia'),false)
 const f=fixture({admin:true,revisao:itemRevisao})
 assert.equal((await decidir(f,true)).status,200)
 assert.deepEqual(f.downloads,[{bucket:'moderacao-perfis',path:itemRevisao.bucket+'/'+itemRevisao.caminho}])
 assert.equal(f.uploads[0].bucket,itemRevisao.bucket)
 assert.equal(f.uploads[0].options.upsert,false)
 assert.equal(f.calls.find(c=>c[0]==='moderacao_decidir_midia')[1].p_aprovar,true)
})
test('rejeição não copia conteúdo; pedido excessivo e decisão anterior são rejeitados',async()=>{
 const f=fixture({admin:true,revisao:itemRevisao})
 assert.equal((await decidir(f,false)).status,200)
 assert.equal(f.downloads.length,0)
 assert.equal(f.uploads.length,0)
 assert.equal(f.calls.find(c=>c[0]==='moderacao_decidir_midia')[1].p_aprovar,false)
 const anterior=fixture({admin:true,revisao:{...itemRevisao,estado:'aprovada'}})
 assert.equal((await decidir(anterior,true)).status,409)
 assert.equal(anterior.uploads.length,0)
 assert.equal((await f.send('perfis-formandos&acao=decidir-moderacao','x'.repeat(1025),'application/json')).status,413)
})
test('repetição de cópia só aceita bytes idênticos e não confirma conflito',async()=>{
 const igual=fixture({admin:true,revisao:itemRevisao,copiaFalha:true,existente:new Blob([png])})
 assert.equal((await decidir(igual,true)).status,200)
 const diferente=fixture({admin:true,revisao:itemRevisao,copiaFalha:true,existente:new Blob(['diferente'])})
 assert.equal((await decidir(diferente,true)).status,409)
 assert.equal(diferente.calls.some(c=>c[0]==='moderacao_decidir_midia'),false)
 const falha=fixture({admin:true,revisao:itemRevisao,decisao:false})
 assert.equal((await decidir(falha,true)).status,409)
})

test('moderador autorizado revisa apenas alvos permitidos; não herda uploads admin',async()=>{
 const permitido=fixture({moderador:true,revisao:itemRevisao})
 assert.equal((await decidir(permitido,false)).status,200)
 assert.equal((await permitido.send('formandos',png)).status,403)
 const bloqueado=fixture({moderador:true,alvoPermitido:false,revisao:itemRevisao})
 assert.equal((await decidir(bloqueado,true)).status,403)
 assert.equal(bloqueado.downloads.length,0)
 assert.equal(bloqueado.calls.some(c=>c[0]==='moderacao_dados_midia'),false)
})

const importar=(f,bucket='perfis-formandos')=>f.send(bucket+'&destino=avatar&acao=importar-avatar-inicial&url=https://evil.example/a',new Uint8Array(),'application/octet-stream')
test('importação Google inicial entra apenas na quarentena e ignora URL enviada pelo cliente',async()=>{
 const f=fixture({formando:'f123',mfa:true,inicial:'https://lh3.googleusercontent.com/a/foto'})
 const r=await importar(f)
 assert.equal(r.status,202)
 assert.equal((await r.json()).publicUrl,null)
 assert.equal(f.externas[0].url,'https://lh3.googleusercontent.com/a/foto')
 assert.equal(f.externas[0].options.redirect,'error')
 assert.equal(f.uploads[0].bucket,'moderacao-perfis')
 assert.equal(f.calls.find(c=>c[0]==='avatar_google_registrar')[1].p_perfil,'f123')
 assert.equal(f.calls.some(c=>c[0]==='moderacao_registrar_midia'),false)
})
test('importação bloqueia conta sem MFA, tentativa já consumida, host inválido e redirect',async()=>{
 const sem=fixture({formando:'f123',mfa:false,inicial:'https://lh3.googleusercontent.com/a'})
 assert.equal((await importar(sem)).status,403)
 assert.equal(sem.externas.length,0)
 const consumida=fixture({formando:'f123',mfa:true})
 assert.equal((await (await importar(consumida)).json()).importado,false)
 assert.equal(consumida.externas.length,0)
 for(const inicial of ['https://lh3.googleusercontent.com.evil.test/a','https://lh3.googleusercontent.com:444/a','https://x@lh3.googleusercontent.com/a','http://lh3.googleusercontent.com/a']){
  const f=fixture({formando:'f123',mfa:true,inicial})
  assert.equal((await (await importar(f)).json()).importado,false)
  assert.equal(f.externas.length,0)
 }
 const f=fixture({formando:'f123',mfa:true,inicial:'https://lh3.googleusercontent.com/a',falhaGoogle:true})
 assert.equal((await importar(f)).status,500)
 assert.equal(f.uploads.length,0)
})
test('importação mantém validação de MIME, tamanho, assinatura e limpeza em erro',async()=>{
 const inicial='https://lh3.googleusercontent.com/a/foto'
 for(const [imagemGoogle,status] of [[new Response('html',{headers:{'content-type':'text/html'}}),415],[new Response('falso',{headers:{'content-type':'image/png'}}),400],[new Response(new Uint8Array(5242881),{headers:{'content-type':'image/png'}}),413]]){
  const f=fixture({formando:'f123',mfa:true,inicial,imagemGoogle})
  assert.equal((await importar(f)).status,status)
  assert.equal(f.uploads.length,0)
 }
 const falha=fixture({formando:'f123',mfa:true,inicial,registro:null})
 assert.equal((await importar(falha)).status,409)
 assert.equal(falha.removals.length,1)
})

const salvarAdmin=(f,destino='avatar',bucket='perfis-administradores',body=png)=>f.send(bucket+'&destino='+destino+'&acao=salvar-midia-admin&perfil=outro',body)
test('admin com MFA salva foto e capa próprias sem revisão manual, com registro e auditoria',async()=>{
 for(const destino of ['avatar','capa']){
  const f=fixture({admin:true})
  const r=await salvarAdmin(f,destino)
  assert.equal(r.status,201)
  const data=await r.json()
  assert.equal(data.pendente,false)
  assert.equal(data.publicUrl,null)
  assert.match(data.path,/^99100000-0000-4000-8000-000000000001\//)
  assert.equal(f.uploads[0].bucket,'moderacao-perfis')
  assert.equal(f.uploads[1].bucket,'perfis-administradores')
  assert.equal(f.calls.find(c=>c[0]==='moderacao_registrar_midia')[1].p_destino,destino)
  assert.equal(f.calls.find(c=>c[0]==='moderacao_decidir_midia')[1].p_revisor,'test-user')
  assert.equal(f.calls.find(c=>c[0]==='moderacao_decidir_midia')[1].p_aprovar,true)
 }
})
test('moderador jamais herda envio direto e continua na fila; formando não pode forjar ação',async()=>{
 const mod=fixture({moderador:true})
 assert.equal((await salvarAdmin(mod)).status,403)
 assert.equal(mod.uploads.length,0)
 const normal=await mod.send('perfis-administradores&destino=avatar',png)
 assert.equal(normal.status,202)
 assert.equal((await normal.json()).pendente,true)
 assert.equal(mod.calls.some(c=>c[0]==='moderacao_decidir_midia'),false)
 const membro=fixture({formando:'f123',mfa:true})
 assert.equal((await salvarAdmin(membro,'avatar','perfis-formandos')).status,403)
 assert.equal(membro.uploads.length,0)
 const sem=fixture()
 assert.equal((await salvarAdmin(sem)).status,403)
 const semPerfil=fixture({admin:true,perfilEquipe:null})
 assert.equal((await salvarAdmin(semPerfil)).status,403)
})
test('salvamento direto preserva validação de arquivo e falha sem aprovar se autorização não for confirmada',async()=>{
 const inv=fixture({admin:true})
 assert.equal((await salvarAdmin(inv,'avatar','perfis-administradores',Buffer.from('texto'))).status,400)
 assert.equal(inv.uploads.length,0)
 const sem=fixture({admin:true,alvoPermitido:false})
 assert.equal((await salvarAdmin(sem)).status,403)
 assert.equal(sem.uploads.length,1)
 assert.equal(sem.calls.some(c=>c[0]==='moderacao_decidir_midia'),false)
 const falha=fixture({admin:true,decisao:false})
 assert.equal((await salvarAdmin(falha)).status,409)
})

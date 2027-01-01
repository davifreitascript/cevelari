import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { requisitosSenha, senhaValida, TAMANHO_MINIMO_SENHA } from '../src/lib/validarSenha.ts'
import { identidadeConvite, conviteCorresponde } from '../src/lib/sessaoConvite.ts'
import { mensagemErroAuth, sessaoAuthIndisponivel } from '../src/lib/errosAutenticacao.ts'

const token = (sub = 'u', session_id = 's') => 'header.' + Buffer.from(JSON.stringify({ sub, session_id })).toString('base64url') + '.signature'
const url = (jwt = token()) => 'https://celevari.com.br/definir-senha#type=invite&access_token=' + jwt + '&refresh_token=mock'
const source = readFileSync('src/lib/supabase.ts','utf8')

test('política real exige 12 caracteres e as quatro classes, sem exigir nova senha no login', () => {
  assert.equal(TAMANHO_MINIMO_SENHA,12)
  for (const senha of ['Aa1!abcdefg','AAAAAAAAAA1!','aaaaaaaaaa1!','Aa!abcdefghi','Aa1abcdefghi','Aa1 abcdefgh']) assert.equal(senhaValida(senha),false,senha)
  assert.equal(senhaValida('Aa1!abcdefgh'),true)
  assert.equal(requisitosSenha('Aa1!abcdefgh').minuscula,true)
  for (const tela of ['DefinirSenha','RedefinirSenha']) {
    const componente = readFileSync('src/pages/'+tela+'.tsx','utf8')
    assert.equal((componente.match(/minLength=\{TAMANHO_MINIMO_SENHA\}/g)||[]).length,2)
  }
  assert.doesNotMatch(readFileSync('src/pages/Login.tsx','utf8'),/TAMANHO_MINIMO_SENHA|minLength/)
})

test('convite rejeita rota direta, link expirado, recuperação e token incompleto', () => {
  assert.equal(identidadeConvite(url()),'u:s')
  assert.equal(identidadeConvite(url().replace('type=invite','type=recovery')),null)
  assert.equal(identidadeConvite(url()+'&error_code=otp_expired'),null)
  assert.equal(identidadeConvite(url().replace('/definir-senha','/login')),null)
  assert.equal(identidadeConvite('https://celevari.com.br/definir-senha'),null)
  assert.equal(identidadeConvite(url().replace('&refresh_token=mock','')),null)
  assert.equal(conviteCorresponde('u:s','u:outra'),false)
  assert.equal(conviteCorresponde('u:s','outro:s'),false)
})

test('mensagens são em português e não exibem dados técnicos ou credenciais', () => {
  for (const erro of [{name:'AuthSessionMissingError'}, {message:'Auth session missing!'}, {code:'session_not_found'}, {error_code:'session_expired'}]) {
    assert.equal(sessaoAuthIndisponivel(erro),true)
    assert.match(mensagemErroAuth(erro,'senha'),/sessão expirou/)
  }
  assert.match(mensagemErroAuth({code:'weak_password'},'senha'),/política de segurança/)
  assert.match(mensagemErroAuth({code:'email_not_confirmed'},'login'),/Confirme seu e-mail/)
  assert.match(mensagemErroAuth({code:'otp_expired'},'senha'),/link expirou/)
  assert.doesNotMatch(mensagemErroAuth({message:'secret123'},'senha'),/secret123/)
})

function preparar({ endereco=url(), erroInicial=null, erroUsuario=null, nivel='aal1', proximo='aal1', outraSessao=false, erroServidor=null } = {}) {
  const sessao = { access_token: token(), user:{id:'u',email_confirmed_at:'2027-01-01'} }
  let atual = outraSessao ? {...sessao, access_token: token('u','outra')} : sessao
  const envios=[]
  const cliente = {auth:{
    initialize:async()=>({error:erroInicial}),
    getSession:async()=>({data:{session:atual},error:null}),
    getUser:async()=>({data:{user:sessao.user},error:erroUsuario}),
    mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:nivel,nextLevel:proximo},error:null})},
    onAuthStateChange:()=>{},
  }}
  const js = stripTypeScriptTypes(source.replace(/^import .*;\n/gm,'').replace(/import\.meta\.env\.[A-Z_]+/g,'"mock"').replace(/export /g,''))
  const contexto = { createClient:()=>cliente, identidadeConvite, conviteCorresponde, senhaValida, atob, console, window:{location:{href:endereco}}, fetch:async(url,opcoes)=>{
    envios.push({url,opcoes})
    return erroServidor ? Response.json(erroServidor,{status:422}) : Response.json({})
  }}
  runInNewContext(js+'\nthis.verificar=verificarSessaoConvite; this.atualizar=atualizarSenhaConvite;',contexto)
  return { verificar:contexto.verificar, atualizar:contexto.atualizar, envios, trocar:()=>{atual={...sessao,access_token:token('u','outra')}} }
}

test('convite válido atualiza apenas token conferido e não permite reutilização', async()=>{
  const p=preparar()
  assert.ok(await p.verificar())
  await p.atualizar('u:s','Aa1!abcdefgh')
  assert.equal(p.envios.length,1)
  assert.equal(p.envios[0].opcoes.headers.Authorization,'Bearer '+token())
  assert.equal(await p.verificar(),null)
})

test('sessão inválida ou MFA pendente nunca envia alteração de senha', async()=>{
  for (const opcoes of [{endereco:'https://celevari.com.br/definir-senha'},{erroInicial:{code:'otp_expired'}},{erroUsuario:{code:'session_not_found'}},{outraSessao:true},{proximo:'aal2'}]) {
    const p=preparar(opcoes)
    assert.equal(await p.verificar(),null)
    await assert.rejects(p.atualizar('u:s','Aa1!abcdefgh'))
    assert.equal(p.envios.length,0)
  }
  const p=preparar()
  assert.ok(await p.verificar())
  p.trocar()
  await assert.rejects(p.atualizar('u:s','Aa1!abcdefgh'))
  assert.equal(p.envios.length,0)
})

test('erro de senha do servidor preserva código e permite nova tentativa',async()=>{
  const p=preparar({erroServidor:{error_code:'weak_password'}})
  await assert.rejects(p.atualizar('u:s','Aa1!abcdefgh'),e=>e.code==='weak_password')
  assert.ok(await p.verificar())
})

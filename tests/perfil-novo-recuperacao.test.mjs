import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { podeConsultarComplementosProprios } from '../src/lib/acessoComplementosPerfil.ts'
import { mensagemErroAuth, sessaoAuthIndisponivel } from '../src/lib/errosAutenticacao.ts'
import { identidadeConvite, conviteCorresponde } from '../src/lib/sessaoConvite.ts'
import { senhaValida } from '../src/lib/validarSenha.ts'

test('formando recém aprovado, sem fator cadastrado, pode consultar personalização; equipe nunca dispensa MFA', () => {
  const base={mfaLoading:false,mfaErro:false,mfaConfigurado:false,mfaVerificado:false}
  assert.equal(podeConsultarComplementosProprios(false,base),true)
  assert.equal(podeConsultarComplementosProprios(true,base),false)
  for(const estado of [{...base,mfaConfigurado:true},{...base,mfaLoading:true},{...base,mfaErro:true}]){
    assert.equal(podeConsultarComplementosProprios(false,estado),false)
    assert.equal(podeConsultarComplementosProprios(true,estado),false)
  }
  const verificado={...base,mfaConfigurado:true,mfaVerificado:true}
  assert.equal(podeConsultarComplementosProprios(false,verificado),true)
  assert.equal(podeConsultarComplementosProprios(true,verificado),true)
  assert.equal(podeConsultarComplementosProprios(true,{...verificado,mfaLoading:true}),false)
})

test('editor usa autorização conferida, diferencia espera da falha e não salva sem acesso confirmado',()=>{
  const hook=readFileSync('src/hooks/useComplementosPerfil.ts','utf8')
  const editor=readFileSync('src/components/EditorPerfilFormando.tsx','utf8')
  assert.match(hook,/podeConsultarComplementosProprios\(equipe,auth\)/)
  assert.match(hook,/rpc\('perfil_complementos_ler'/)
  assert.match(hook,/dados:error\?null:complementosPadrao\(data\)/)
  assert.match(editor,/disabled=\{consultaComplementos.carregando&&!dadosComplementos\}/)
  assert.match(editor,/if \(consultaComplementos.erro\) consultaComplementos.recarregar\(\)/)
  assert.match(editor,/!dadosComplementos \|\| !consultaComplementos.permitido/)
  assert.doesNotMatch(editor,/Carregando personalização\. Tente novamente/)
})

test('mensagem real de 422 sem código é traduzida, mesmo quando a resposta usa msg',()=>{
  for(const erro of [{message:'Password should be at least 12 characters.'},{msg:'Password should be at least 12 characters.',status:422}]){
    assert.equal(mensagemErroAuth(erro,'senha'),'Sua senha precisa ter pelo menos 12 caracteres.')
  }
  assert.match(mensagemErroAuth({code:'weak_password'},'senha'),/política de segurança/)
  assert.match(mensagemErroAuth({code:'same_password'},'senha'),/diferente/)
  assert.match(mensagemErroAuth({code:'session_not_found'},'senha'),/sessão expirou/)
  assert.match(mensagemErroAuth({status:503},'senha'),/conectar/)
})

const jwt=(id='u',sid='s')=>'header.'+Buffer.from(JSON.stringify({sub:id,session_id:sid})).toString('base64url')+'.signature'
function preparar({nivel='aal1',proximo='aal1',erroServidor=null,evento='PASSWORD_RECOVERY',erroMfa=null}={}){
  let sessao={user:{id:'u',email_confirmed_at:'2027-01-01'},access_token:jwt()}
  let callback
  const chamadas=[]
  let encerramentos=0
  const cliente={auth:{
    onAuthStateChange:fn=>{callback=fn},
    getSession:async()=>({data:{session:sessao},error:null}),
    mfa:{getAuthenticatorAssuranceLevel:async(token)=>{assert.equal(token,sessao.access_token);return {data:{currentLevel:nivel,nextLevel:proximo},error:erroMfa}}},
    signOut:async()=>{encerramentos++;sessao=null;return {error:null}},
  }}
  const fonte=readFileSync('src/lib/supabase.ts','utf8')
  const js=stripTypeScriptTypes(fonte.replace(/^import .*;\n/gm,'').replace(/import\.meta\.env\.[A-Z_]+/g,'"mock"').replace(/export /g,''))
  const ctx={createClient:()=>cliente,identidadeConvite,conviteCorresponde,senhaValida,atob,console,window:{location:{href:'https://celevari.com.br/redefinir-senha'}},fetch:async(url,opcoes)=>{
    chamadas.push({url,opcoes})
    return url.endsWith('/user')&&erroServidor?Response.json(erroServidor,{status:422}):Response.json({})
  }}
  runInNewContext(js+'\nthis.atualizar=atualizarSenhaRecuperacao;',ctx)
  const inicial=sessao
  callback(evento,sessao)
  return {chamadas,atualizar:(senha='Aa1!abcdefgh')=>ctx.atualizar(inicial,'u:s',senha),trocar:()=>{sessao={user:{id:'u'},access_token:jwt('u','outra')};callback('SIGNED_IN',sessao)},encerramentos:()=>encerramentos}
}

test('recuperação válida de nova conta sem MFA utiliza o token conferido, revoga sessões e encerra login',async()=>{
  const p=preparar()
  assert.equal(await p.atualizar(),true)
  assert.equal(p.chamadas.length,2)
  assert.match(p.chamadas[0].url,/\/auth\/v1\/user$/)
  assert.equal(p.chamadas[0].opcoes.headers.Authorization,'Bearer '+jwt())
  assert.match(p.chamadas[1].url,/logout\?scope=global/)
  assert.equal(p.encerramentos(),1)
})

test('recuperação não permite senha fraca, sessão normal, troca de conta ou segundo fator pendente',async()=>{
  for(const opcoes of [{evento:'SIGNED_IN'},{proximo:'aal2'},{erroMfa:{code:'session_not_found'}}]){
    const p=preparar(opcoes)
    await assert.rejects(p.atualizar())
    assert.equal(p.chamadas.length,0)
  }
  const conta=preparar();conta.trocar()
  await assert.rejects(conta.atualizar(),sessaoAuthIndisponivel)
  assert.equal(conta.chamadas.length,0)
  const fraca=preparar();await assert.rejects(fraca.atualizar('Aa1!abc'))
  assert.equal(fraca.chamadas.length,0)
})

test('422 sem código mantém mensagem útil, não registra sucesso e não revoga sessões antes da alteração',async()=>{
  const p=preparar({erroServidor:{msg:'Password should be at least 12 characters.'}})
  await assert.rejects(p.atualizar(),e=>mensagemErroAuth(e,'senha')==='Sua senha precisa ter pelo menos 12 caracteres.')
  assert.equal(p.chamadas.length,1)
  assert.equal(p.encerramentos(),0)
})

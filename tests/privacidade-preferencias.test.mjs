import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CHAVE_PRIVACIDADE, PRAZO_PREFERENCIAS, lerPreferenciasPrivacidade, salvarPreferenciasPrivacidade, personalizacaoPermitida, lerPersonalizacao, salvarPersonalizacao } from '../src/lib/privacidadePreferencias.ts'
function fakeStorage(entries=[]) {
  const dados=new Map(entries)
  return {dados,getItem:k=>dados.get(k)??null,setItem:(k,v)=>dados.set(k,v),removeItem:k=>dados.delete(k)}
}
test('consentimento opcional desativado por padrão, versão inválida ou expirada',()=>{
  const s=fakeStorage()
  const agora=Date.now()
  assert.equal(lerPreferenciasPrivacidade(agora,s),null)
  s.setItem(CHAVE_PRIVACIDADE,JSON.stringify({versao:1,personalizacao:true,atualizadoEm:agora-PRAZO_PREFERENCIAS}))
  assert.equal(lerPreferenciasPrivacidade(agora,s),null)
  s.setItem(CHAVE_PRIVACIDADE,JSON.stringify({versao:2,personalizacao:true,atualizadoEm:agora}))
  assert.equal(lerPreferenciasPrivacidade(agora,s),null)
  s.setItem(CHAVE_PRIVACIDADE,JSON.stringify({versao:1,personalizacao:true,atualizadoEm:agora+1}))
  assert.equal(lerPreferenciasPrivacidade(agora,s),null)
  s.setItem(CHAVE_PRIVACIDADE,'bad JSON')
  assert.equal(lerPreferenciasPrivacidade(agora,s),null)
})
test('recusa e revogação removem apenas preferências opcionais, mantendo sessão e segurança',()=>{
  const s=fakeStorage([['celevari.tema','dark'],['celevari.painel.menu-recolhido','1'],['celevari.painel.menu-largura','300'],['sb-test-auth-token','sessao'],['celevari.central.lidas.v1:visitante','[]'],['pix-direto:token:123','token']])
  assert.equal(personalizacaoPermitida(s),false)
  assert.equal(salvarPreferenciasPrivacidade(true,s).persistido,true)
  assert.equal(personalizacaoPermitida(s),true)
  assert.equal(salvarPreferenciasPrivacidade(false,s).persistido,true)
  assert.equal(personalizacaoPermitida(s),false)
  for(const k of ['celevari.tema','celevari.painel.menu-recolhido','celevari.painel.menu-largura']) assert.equal(s.getItem(k),null)
  for(const k of ['sb-test-auth-token','celevari.central.lidas.v1:visitante','pix-direto:token:123']) assert.notEqual(s.getItem(k),null)
  assert.equal(lerPreferenciasPrivacidade(Date.now(),s)?.personalizacao,false)
  assert.equal(salvarPreferenciasPrivacidade(true,s).persistido,true)
  assert.equal(personalizacaoPermitida(s),true)
})
test('preferências visuais só leem e gravam após consentimento explícito',()=>{
  const anterior=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const s=fakeStorage([['celevari.tema','dark']])
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:s})
    assert.equal(lerPersonalizacao('celevari.tema'),null)
    salvarPersonalizacao('celevari.tema','light')
    assert.equal(s.getItem('celevari.tema'),'dark')
    salvarPreferenciasPrivacidade(true)
    assert.equal(lerPersonalizacao('celevari.tema'),'dark')
    salvarPersonalizacao('celevari.tema','light')
    assert.equal(s.getItem('celevari.tema'),'light')
    salvarPreferenciasPrivacidade(false)
    salvarPersonalizacao('celevari.tema','dark')
    assert.equal(s.getItem('celevari.tema'),null)
    assert.equal(lerPersonalizacao('celevari.tema'),null)
  } finally {
    if(anterior)Object.defineProperty(globalThis,'localStorage',anterior)
    else delete globalThis.localStorage
  }
})
test('falha de armazenamento não permite persistência opcional',()=>{
  const s=fakeStorage([[CHAVE_PRIVACIDADE,JSON.stringify({versao:1,personalizacao:true,atualizadoEm:Date.now()})]])
  s.setItem=()=>{throw new Error('quota')}
  s.removeItem=()=>{throw new Error('blocked')}
  assert.equal(salvarPreferenciasPrivacidade(false,s).persistido,false)
  assert.equal(personalizacaoPermitida(s),false)
  salvarPreferenciasPrivacidade(false,fakeStorage())
})
test('controle de privacidade tem acesso permanente, escolhas equivalentes e integração com aparência',()=>{
  const banner=readFileSync('src/components/PreferenciasPrivacidade.tsx','utf8')
  const css=readFileSync('src/styles/privacidade-preferencias.css','utf8')
  const html=readFileSync('index.html','utf8')
  const theme=readFileSync('src/components/ThemeToggle.tsx','utf8')
  const menu=readFileSync('src/lib/preferenciaMenu.ts','utf8')
  assert.match(banner,/Somente essenciais/)
  assert.match(banner,/Aceitar todos/)
  assert.match(banner,/Salvar preferências/)
  assert.match(banner,/Não utilizada/)
  assert.match(banner,/aria-labelledby="cv-privacidade-titulo"/)
  assert.match(css,/body:has\(\.cv-ai-launcher\):has\(\.cv-privacidade-banner\)/)
  assert.match(html,/p\.personalizacao === true/)
  assert.match(html,/180 \* 24 \* 60 \* 60 \* 1000/)
  assert.match(theme,/salvarPersonalizacao\(key/)
  assert.match(menu,/salvarPersonalizacao\(CHAVE_MENU/)
  for(const path of ['src/components/Footer.tsx','src/pages/Login.tsx','src/components/PainelSidebar.tsx','src/pages/PoliticaDePrivacidade.tsx']) assert.match(readFileSync(path,'utf8'),/abrirPreferenciasPrivacidade/)
})

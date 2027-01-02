import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { FunctionsHttpError } from '@supabase/supabase-js'
import CelevariAIIcon from '../components/CelevariAIIcon'
import PainelSidebar from '../components/PainelSidebar'
import { useAuth } from '../context/AuthContext'
import { useDialogo } from '../context/DialogoContext'
import { supabase } from '../lib/supabase'
import '../styles/celevari-ai.css'

type Config={ativo:boolean;validado_em:string|null;limite_diario:number;orcamento_microusd:number;consumo_microusd:number;perguntas:number}
const usd=(v:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:4}).format(v/1000000)

export default function AdminCelevariAI(){
 const {signOut}=useAuth(),navigate=useNavigate(),confirmar=useDialogo()
 const [config,setConfig]=useState<Config|null>(null)
 const [ativo,setAtivo]=useState(false)
 const [limite,setLimite]=useState(10)
 const [orcamento,setOrcamento]=useState('1.5')
 const [ocupado,setOcupado]=useState(false)
 const [testando,setTestando]=useState(false)
 const travaTeste=useRef(false)
 const [erro,setErro]=useState('')
 const [salvo,setSalvo]=useState('')
 const [revisao,setRevisao]=useState(0)
 useEffect(()=>{
  let vigente=true
  void(async()=>{try{
   const {data,error}=await supabase.rpc('celevari_ia_admin_status')
   if(error||!data)throw error
   if(vigente){setConfig(data);setAtivo(data.ativo);setLimite(data.limite_diario);setOrcamento(String(data.orcamento_microusd/1000000));setErro('')}
  }catch{if(vigente)setErro('Não foi possível carregar as configurações da IA. Verifique sua sessão.')}})()
  return()=>{vigente=false}
 },[revisao])
 async function salvar(e:FormEvent){
  e.preventDefault()
  if(ocupado||testando||!config)return
  if(ativo&&!config.validado_em){setErro('Teste a integração antes de ativar a IA.');return}
  const valor=Math.round(Number(orcamento)*1000000)
  if(!Number.isInteger(limite)||limite<1||limite>10||!Number.isFinite(valor)||valor<100000||valor>1500000){setErro('Informe limites válidos.');return}
  if(ativo&&!config.ativo&&!(await confirmar({titulo:'Ativar Celevari AI?',mensagem:'A IA passará a consumir créditos da API da OpenAI. Confira se a chave foi configurada e se você autorizou o processamento das mensagens.',acao:'Ativar',tom:'aviso'})))return
  setOcupado(true);setErro('');setSalvo('')
  try{
   const {data,error}=await supabase.rpc('celevari_ia_admin_configurar',{p_ativo:ativo,p_limite:limite,p_orcamento:valor})
   if(error||!data)throw error
   setConfig(data);setSalvo('Configurações atualizadas.')
  }catch{setErro('Não foi possível salvar. Confira os limites e sua sessão.')}
  finally{setOcupado(false)}
 }
 async function testar(){
  if(travaTeste.current||ocupado||!config)return
  travaTeste.current=true;setTestando(true);setErro('');setSalvo('')
  try{
   const {data,error}=await supabase.functions.invoke('celevari-ai',{body:{acao:'testar'}})
   if(error){
    if(error instanceof FunctionsHttpError){const detalhe=await error.context.json().catch(()=>null);if(typeof detalhe?.mensagem==='string')throw new Error(detalhe.mensagem)}
    throw new Error('Não foi possível comunicar com o assistente.')
   }
   if(data?.sucesso!==true)throw new Error('A integração não foi confirmada.')
   const {data:atual,error:erroAtual}=await supabase.rpc('celevari_ia_admin_status')
   if(erroAtual||!atual?.validado_em)throw new Error('O teste não foi registrado. Atualize esta página.')
   setConfig(atual);setSalvo('Integração validada. Agora você pode ativar o assistente.')
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível validar a integração.')}
  finally{travaTeste.current=false;setTestando(false)}
 }
 return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
  <PainelSidebar area="admin" onLogout={async()=>{await signOut();navigate('/login',{replace:true})}}/>
  <main className="cv-painel cv-ai-admin flex-1 min-w-0 p-5 md:p-10">
   <div className="max-w-3xl mx-auto space-y-5">
    <header className="cv-ai-admin-header"><span className="cv-ai-marca"><CelevariAIIcon size={30}/></span><div><h1 className="text-3xl font-semibold">Celevari AI</h1><p className="cv-ai-muted">Disponibilidade, orçamento e consumo do assistente.</p></div></header>
    {erro&&<p role="alert" className="cv-ai-error">{erro}</p>}
    {!config?<button type="button" className="underline" onClick={()=>setRevisao(r=>r+1)}>Tentar novamente</button>:<>
     <section className="cv-ai-admin-card">
      <h2 className="font-semibold">Consumo neste mês</h2>
      <div className="cv-ai-admin-metrics"><div><p className="cv-ai-muted">Custo contabilizado</p><strong>{usd(config.consumo_microusd)}</strong></div><div><p className="cv-ai-muted">Orçamento</p><strong>{usd(config.orcamento_microusd)}</strong></div><div><p className="cv-ai-muted">Perguntas</p><strong>{config.perguntas}</strong></div></div>
      <div className="cv-ai-admin-meter" role="progressbar" aria-label="Consumo do orçamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.round(config.consumo_microusd/config.orcamento_microusd*100))}><span style={{width:Math.min(100,config.consumo_microusd/config.orcamento_microusd*100)+'%'}}/></div>
      <p className="cv-ai-muted">Inclui reservas para chamadas sem confirmação de custo. O valor não é a fatura oficial da OpenAI; impostos e câmbio não estão inclusos.</p>
     </section>
     <section className="cv-ai-admin-card">
      <h2 className="font-semibold">Integração com a OpenAI</h2>
      <p className="cv-ai-muted">{config.validado_em?'Conexão validada.':'Ainda não validada. Faça um teste de conectividade antes de ativar o chat.'} O teste envia uma pergunta fixa, sem dados pessoais, e conta no orçamento.</p>
      <button type="button" disabled={testando||ocupado} onClick={()=>void testar()}>{testando?'Testando conexão…':'Testar integração'}</button>
     </section>
     <form onSubmit={salvar} className="cv-ai-admin-card">
      <h2 className="font-semibold">Configurações</h2>
      <label style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><span>Disponibilizar assistente</span><input type="checkbox" checked={ativo} onChange={e=>setAtivo(e.target.checked)} disabled={ocupado||testando||(!config.validado_em&&!config.ativo)}/></label>
      <p className="cv-ai-muted">A chave deve estar em um segredo do Supabase, nunca nesta tela.</p>
      <label>Perguntas por usuário por dia<input type="number" min={1} max={10} step={1} required value={limite} onChange={e=>setLimite(Number(e.target.value))} disabled={ocupado}/></label>
      <label>Orçamento mensal (US$)<input type="number" min=".10" max="1.5" step=".10" required value={orcamento} onChange={e=>setOrcamento(e.target.value)} disabled={ocupado}/></label>
      <button type="submit" disabled={ocupado||testando}>{ocupado?'Salvando…':'Salvar configurações'}</button>
      {salvo&&<p role="status" className="cv-ai-muted">{salvo}</p>}
     </form>
    </>}
   </div>
  </main>
 </div>
}

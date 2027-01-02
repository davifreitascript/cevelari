import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUp, ChevronLeft, ChevronRight, History, LoaderCircle, MessageCircle, Plus, Trash2, X } from 'lucide-react'
import CelevariAIIcon from './CelevariAIIcon'
import { useAuth } from '../context/AuthContext'
import { useDialogo } from '../context/DialogoContext'
import { supabase } from '../lib/supabase'
import { maxPerguntaIA, perguntarIA, type CategoriaIA, type ConversaIA, type StatusIA, type TurnoIA } from '../lib/celevariIa'
import '../styles/celevari-ai.css'

const publicas=new Set(['/','/turma','/formandos','/equipe','/galeria','/presentes','/sobre','/como-funciona','/changelog','/contato','/conta'])
function rotaChat(path:string){return publicas.has(path)||/^\/(formandos|equipe)\/[^/]+$/.test(path)||/^\/(admin|moderador)(\/|$)/.test(path)||/^\/formando\/(painel|presentes|pix|seguranca)$/.test(path)}
const sugestoes:Record<CategoriaIA,string[]>={
 visitante:['Como funciona a Celevari?','Como contribuir com presentes?','Como proteger minha conta?'],
 formando:['Como personalizar meu perfil?','Como gerenciar meus presentes?','Como funciona o Pix?'],
 admin:['Como funciona a moderação?','Como gerenciar os formandos?','Como funciona a segurança da conta?'],
 moderador:['Como funciona a moderação?','Como editar meu perfil?','Como proteger minha conta?'],
}
const linksComuns:Record<string,string>={'/conta':'Minha conta','/turma':'Turma','/formandos':'Formandos','/presentes':'Presentes','/galeria':'Galeria','/contato':'Fale conosco','/como-funciona':'Como funciona','/termos-de-uso':'Termos de Uso','/politica-de-privacidade':'Política de Privacidade'}
function TextoComLinks({texto,categoria,onNavegar}:{texto:string;categoria:CategoriaIA;onNavegar:()=>void}){
 const rotas:Record<string,string>={...linksComuns,...(categoria==='formando'?{'/formando/painel':'Meu painel','/formando/presentes':'Meus presentes','/formando/pix':'Minhas chaves Pix'}:categoria==='admin'?{'/admin':'Administração','/admin/moderacao':'Moderação'}:categoria==='moderador'?{'/moderador':'Moderação'}:{})}
 return <>{texto.split(/(\/[a-z0-9-]+(?:\/[a-z0-9-]+)*)/g).map((parte,i)=>rotas[parte]?<Link key={i} to={parte} onClick={onNavegar}>{rotas[parte]}</Link>:parte)}</>
}

export default function CelevariAI(){
 const {session,loading,mfaLoading,mfaErro,mfaConfigurado,mfaVerificado}=useAuth()
 const {pathname}=useLocation()
 const usuario=session?.user.id??null
 const elegivel=!!usuario&&!loading&&!mfaLoading&&!mfaErro&&(!mfaConfigurado||mfaVerificado)&&rotaChat(pathname)
 const [dados,setDados]=useState<{id:string;status:StatusIA}|null>(null)
 useEffect(()=>{
  if(!elegivel||!usuario)return
  let ativo=true
  void (async()=>{
   try{const {data,error}=await supabase.rpc('celevari_ia_status');if(ativo)setDados(!error&&(data?.ativo===true||data?.tem_historico===true)?{id:usuario,status:data}:null)}catch{if(ativo)setDados(null)}
  })()
  return()=>{ativo=false}
 },[usuario,elegivel,pathname])
 if(!elegivel||dados?.id!==usuario||(!dados.status.ativo&&!dados.status.tem_historico))return null
 return <Chat key={usuario} status={dados.status}/>
}
function Chat({status}:{status:StatusIA}){
 const [aberto,setAberto]=useState(false)
 const [ciente,setCiente]=useState(false)
 const [lista,setLista]=useState<ConversaIA[]>([])
 const [historico,setHistorico]=useState(false)
 const [conversa,setConversa]=useState<string|null>(null)
 const [turnos,setTurnos]=useState<TurnoIA[]>([])
 const [pergunta,setPergunta]=useState('')
 const [ocupado,setOcupado]=useState(false)
 const [carregando,setCarregando]=useState(false)
 const [erro,setErro]=useState('')
 const [restantes,setRestantes]=useState(status.restantes)
 const dialogo=useRef<HTMLDialogElement>(null)
 const fim=useRef<HTMLDivElement>(null)
 const campo=useRef<HTMLTextAreaElement>(null)
 const botao=useRef<HTMLButtonElement>(null)
 const request=useRef<AbortController|null>(null)
 const operacao=useRef(0)
 const vivo=useRef(true)
 const trava=useRef(false)
 const confirmar=useDialogo()
 useEffect(()=>{vivo.current=true;return()=>{vivo.current=false;request.current?.abort()}},[])
 useEffect(()=>{if(aberto&&!historico)fim.current?.scrollIntoView({block:'end',behavior:'instant'})},[turnos,aberto,historico])
 function fechar(){dialogo.current?.close();setAberto(false);botao.current?.focus()}
 async function atualizarLista(){
  const {data,error}=await supabase.from('celevari_ia_conversas').select('id,titulo,atualizado_em').order('atualizado_em',{ascending:false}).limit(100)
  if(!vivo.current)return
  if(error){setErro('Não foi possível carregar o histórico.');return}
  setLista(data??[])
 }
 function abrir(){
  setAberto(true);dialogo.current?.showModal();if(!ocupado)void atualizarLista().catch(()=>{if(vivo.current)setErro('Não foi possível carregar o histórico.')})
 }
 async function selecionar(id:string){
  if(trava.current)return
  const n=++operacao.current;setCarregando(true);setErro('')
  try{
   const {data,error}=await supabase.from('celevari_ia_turnos').select('id,pergunta,resposta,estado,criado_em').eq('conversa_id',id).order('criado_em').limit(100)
   if(!vivo.current||n!==operacao.current)return
   if(error)throw error
   setConversa(id);setTurnos(data??[]);setHistorico(false)
  }catch{if(vivo.current&&n===operacao.current)setErro('Não foi possível abrir a conversa.')}
  finally{if(vivo.current&&n===operacao.current)setCarregando(false)}
 }
 function nova(){
  if(trava.current)return
  operacao.current++;setCarregando(false);setConversa(null);setTurnos([]);setPergunta('');setErro('');setHistorico(false)
 }
 async function excluir(id:string){
  if(trava.current||carregando)return
  if(!await confirmar({titulo:'Excluir conversa?',mensagem:'As mensagens desta conversa serão removidas da Celevari.',acao:'Excluir',tom:'perigo'}))return
  if(trava.current||!vivo.current)return
  setCarregando(true)
  try{
   const {error}=await supabase.from('celevari_ia_conversas').delete().eq('id',id)
   if(error)throw error
   if(!vivo.current)return
   setLista(l=>l.filter(c=>c.id!==id));if(conversa===id)nova()
  }catch{if(vivo.current)setErro('Não foi possível excluir a conversa.')}
  finally{if(vivo.current)setCarregando(false)}
 }
 async function enviar(e?:FormEvent){
  e?.preventDefault()
  const texto=pergunta.trim()
  if(!status.ativo||!texto||texto.length>maxPerguntaIA||!ciente||trava.current||carregando||restantes<=0)return
  trava.current=true;setOcupado(true);setErro('');setPergunta('')
  const id=crypto.randomUUID(),ctrl=new AbortController()
  request.current=ctrl
  let iniciou=false
  setTurnos(t=>[...t,{id,pergunta:texto,resposta:null,estado:'pendente',criado_em:new Date().toISOString()}])
  try{
   await perguntarIA(texto,conversa,id,ctrl.signal,evento=>{
    if(!vivo.current||ctrl.signal.aborted)return
    if(evento.tipo==='inicio'){iniciou=true;setConversa(evento.conversa);setRestantes(evento.restantes)}
    else if(evento.tipo==='delta')setTurnos(t=>t.map(v=>v.id===id?{...v,resposta:(v.resposta??'')+evento.texto}:v))
    else if(evento.tipo==='fim')setTurnos(t=>t.map(v=>v.id===id?{...v,estado:'concluido'}:v))
    else if(evento.tipo==='erro'){setErro(evento.mensagem);setTurnos(t=>t.map(v=>v.id===id?{...v,resposta:null,estado:'erro'}:v))}
   })
  }catch(e){
   if(vivo.current&&!ctrl.signal.aborted){
    setErro(e instanceof Error?e.message:'Não foi possível enviar. Tente novamente.')
    setTurnos(t=>iniciou?t.map(v=>v.id===id?{...v,estado:'erro',resposta:null}:v):t.filter(v=>v.id!==id))
    if(!iniciou)setPergunta(texto)
   }
  }finally{
   if(vivo.current){trava.current=false;request.current=null;setOcupado(false);void atualizarLista().catch(()=>{})}
  }
 }
 return <>
  <button ref={botao} className="cv-ai-launcher" type="button" aria-label="Abrir Celevari AI" aria-haspopup="dialog" aria-expanded={aberto} onClick={abrir}><span className="cv-ai-launcher-mark"><CelevariAIIcon size={23}/></span><span className="cv-ai-launcher-label">Celevari AI</span></button>
  {createPortal(<dialog ref={dialogo} className="cv-ai-dialog" aria-labelledby="cv-ai-titulo" onCancel={e=>{e.preventDefault();fechar()}}>
   <header className="cv-ai-header">
    {historico?<button type="button" className="cv-ai-icon" aria-label="Voltar à conversa" onClick={()=>setHistorico(false)}><ChevronLeft size={21}/></button>:<span className="cv-ai-marca"><CelevariAIIcon size={25}/></span>}
    <div className="cv-ai-heading"><h2 id="cv-ai-titulo">{historico?'Conversas':'Celevari AI'}</h2><p>{historico?'Seu histórico privado':<><span className={'cv-ai-status-dot'+(status.ativo?' cv-ai-status-active':'')}/>{status.ativo?'Assistente virtual':'Indisponível'}</>}</p></div>
    {!historico&&<button type="button" className="cv-ai-icon" aria-label="Histórico" data-tooltip="Histórico" disabled={ocupado} onClick={()=>{setHistorico(true);void atualizarLista().catch(()=>{})}}><History size={19}/></button>}
    <button type="button" className="cv-ai-icon" aria-label="Nova conversa" data-tooltip="Nova conversa" disabled={ocupado||carregando} onClick={nova}><Plus size={21}/></button>
    <button type="button" className="cv-ai-icon" aria-label="Fechar assistente" onClick={fechar}><X size={21}/></button>
   </header>
   <div className="cv-ai-body" aria-busy={carregando}>
    {historico?<div className="cv-ai-conversas">
      {lista.length===0?<div className="cv-ai-history-empty"><History size={28}/><p>Nenhuma conversa por enquanto.</p><button type="button" onClick={nova}>Iniciar uma conversa</button></div>:lista.map(c=><div className="cv-ai-conversa" key={c.id}><button type="button" disabled={carregando} onClick={()=>void selecionar(c.id)}><MessageCircle size={16}/><span>{c.titulo}</span></button><button type="button" className="cv-ai-icon" aria-label={'Excluir '+c.titulo} disabled={carregando} onClick={()=>void excluir(c.id)}><Trash2 size={17}/></button></div>)}
    </div>:<>
      {turnos.length===0&&<div className="cv-ai-welcome"><span className="cv-ai-welcome-icon"><CelevariAIIcon size={43}/></span><h3>Como posso ajudar?</h3><p>Estou aqui para tirar suas dúvidas sobre a Celevari.</p>{status.ativo&&restantes>0&&<div className="cv-ai-sugestoes" aria-label="Sugestões de perguntas">{sugestoes[status.categoria].map(s=><button type="button" key={s} disabled={carregando||ocupado} onClick={()=>{setPergunta(s);campo.current?.focus()}}><span>{s}</span><ChevronRight size={17} aria-hidden="true"/></button>)}</div>}</div>}
      {turnos.map(t=><div className="cv-ai-turno" key={t.id}><p className="cv-ai-user">{t.pergunta}</p>{t.resposta?<div className="cv-ai-answer"><span className="cv-ai-answer-mark"><CelevariAIIcon size={20}/></span><div className="cv-ai-answer-content"><span className="cv-ai-answer-name">Celevari AI</span><p><TextoComLinks texto={t.resposta} categoria={status.categoria} onNavegar={fechar}/></p></div></div>:t.estado==='pendente'?<div className="cv-ai-answer" role="status"><span className="cv-ai-answer-mark"><CelevariAIIcon size={20}/></span><div className="cv-ai-answer-content"><span className="cv-ai-answer-name">Celevari AI</span><p className="cv-ai-thinking">{ocupado&&<span className="cv-ai-thinking-dots" aria-hidden="true"><i/><i/><i/></span>}{ocupado?'Preparando resposta…':'Resposta não concluída.'}</p></div></div>:<p className="cv-ai-muted">Não foi possível responder.</p>}</div>)}
      <div ref={fim}/>
    </>}
   </div>
   {erro&&<p className="cv-ai-error" role="alert">{erro}</p>}
   {!historico&&<footer className="cv-ai-footer">
    {!status.ativo&&<p className="cv-ai-muted">O assistente está desativado. Você ainda pode consultar ou excluir seu histórico.</p>}
    {status.ativo&&!ciente&&<label className="cv-ai-consent"><input type="checkbox" checked={ciente} onChange={e=>setCiente(e.target.checked)}/><span>Entendo que minhas mensagens e o contexto da conversa serão enviados à OpenAI para gerar respostas. Não compartilhe dados sensíveis. O histórico fica salvo na Celevari e pode ser excluído.</span></label>}
    <form className="cv-ai-composer" onSubmit={enviar}>
     <textarea ref={campo} value={pergunta} maxLength={maxPerguntaIA} onChange={e=>setPergunta(e.target.value)} placeholder="Pergunte sobre a Celevari…" aria-label="Sua pergunta" rows={2} disabled={!status.ativo||ocupado||carregando||restantes<=0} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void enviar()}}}/>
     <button type="submit" disabled={!status.ativo||!ciente||!pergunta.trim()||ocupado||carregando||restantes<=0} aria-label="Enviar pergunta">{ocupado?<LoaderCircle size={19} className="cv-ai-spin"/>:<ArrowUp size={20}/>}</button>
    </form>
    <div className="cv-ai-meta"><span className="cv-ai-quota">{restantes===1?'1 pergunta restante hoje':restantes+' perguntas restantes hoje'}</span><span>{pergunta.length}/{maxPerguntaIA}</span></div>
    <p className="cv-ai-disclaimer">A IA pode cometer erros. <Link to="/contato" onClick={fechar}>Fale conosco</Link> · <Link to="/politica-de-privacidade" onClick={fechar}>Privacidade</Link></p>
   </footer>}
  </dialog>,document.body)}
 </>
}

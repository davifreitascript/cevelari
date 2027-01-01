import { useDialogo } from '../context/DialogoContext'
import { ExternalLink, RefreshCw, Search, ShieldCheck, ShieldMinus, UserRound, UserPlus } from 'lucide-react'
import '../styles/moderacao.css'
import '../styles/admin-management.css'
import '../styles/admin-moderadores.css'
import {useEffect,useState,useRef,useCallback} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import ImagemProtegida from '../components/ImagemProtegida'
import SeloVerificado from '../components/SeloVerificado'
import Skeleton from '../components/Skeleton'
import {useAuth} from '../context/AuthContext'
import {useToast} from '../context/ToastContext'
import {supabase} from '../lib/supabase'
import {avatarOficial,bucketPerfilAdmin} from '../lib/perfilFormando'
type M={email:string;ativo:boolean;alterado_em:string;perfil_id:string|null;nome:string|null;username:string|null;avatar_path:string|null;publicado:boolean}
type Filtro='todos'|'ativos'|'removidos'
const dataLocal=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',dateStyle:'short'})
function FotoModerador({m}:{m:M}){
 const foto=m.ativo&&m.perfil_id?avatarOficial(m.avatar_path,m.perfil_id,null,bucketPerfilAdmin):null
 const [visivel,setVisivel]=useState(false)
 const [falhou,setFalhou]=useState(false)
 const falha=useCallback(()=>{setFalhou(true);setVisivel(false)},[])
 return <span className="cv-mr-avatar" aria-hidden="true">
  {!visivel&&<UserRound size={21}/>}
  {foto&&!falhou&&<ImagemProtegida tamanho={192} src={foto} alt="" className="cv-mr-avatar-img" data-loaded={visivel} onLoad={()=>setVisivel(true)} onError={falha} onUnavailable={falha}/>}
 </span>
}
export default function AdminModeradores(){
  const confirmarAcao = useDialogo()
 const {signOut,session}=useAuth(),navigate=useNavigate(),toast=useToast()
 const [dados,setDados]=useState<{chave:string;lista:M[]}|null>(null)
 const [email,setEmail]=useState(''),[rev,setRev]=useState(0),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState(false)
 const [filtro,setFiltro]=useState<Filtro>('todos'),[busca,setBusca]=useState('')
 const [carregando,setCarregando]=useState(true)
 const trava=useRef(false)
 const chave=session?.user.id??''
 const lista=dados?.chave===chave?dados.lista:[]
 const ativos=lista.filter(m=>m.ativo).length
 const termo=busca.trim().toLocaleLowerCase('pt-BR')
 const visiveis=lista.filter(m=>(filtro==='todos'||(filtro==='ativos'?m.ativo:!m.ativo))&&(!termo||[m.email,m.nome,m.username].some(v=>v?.toLocaleLowerCase('pt-BR').includes(termo))))
 useEffect(()=>{let ativo=true;void (async()=>{try{
  const {data,error}=await supabase.rpc('moderadores_perfis_listar');if(error)throw error
  if(ativo){setDados({chave,lista:data??[]});setErro(false)}
 }catch{if(ativo){setErro(true);setDados(null)}}finally{if(ativo)setCarregando(false)}})();return()=>{ativo=false}},[rev,chave])
 function atualizar(){setCarregando(true);setRev(x=>x+1)}
 async function alterar(alvo:string,ativo:boolean){
  if(trava.current||!alvo.trim())return
  if(!(await confirmarAcao({ titulo: ativo?'Nomear moderador?':'Remover moderador?', mensagem: (ativo?'Nomear ':'Remover ')+alvo+' como moderador?', acao: ativo?'Nomear':'Remover', tom: ativo ? 'aviso' : 'perigo' })))return
  if(trava.current)return
  trava.current=true;setOcupado(true)
  try{const {data,error}=await supabase.rpc('moderadores_alterar',{p_email:alvo.trim(),p_ativo:ativo});if(error||data!==true)throw error??new Error('Não confirmado');toast('sucesso',ativo?'Moderador nomeado.':'Acesso de moderador removido.');setEmail('');atualizar()}
  catch{toast('erro','Não foi possível alterar. Verifique se a conta está verificada, aceitou os termos e não é administrativa.')}
  finally{trava.current=false;setOcupado(false)}
 }
 return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
  <PainelSidebar area="admin" onLogout={async()=>{await signOut();navigate('/login',{replace:true})}}/>
  <main className="cv-painel cv-moderacao cv-admin-management cv-mr flex-1 min-w-0"><div className="cv-am-content">
   <header className="cv-am-header"><h1>Moderadores</h1><button type="button" className="cv-am-icon cv-am-refresh" aria-label="Atualizar moderadores" data-tooltip="Atualizar" disabled={carregando||ocupado} onClick={atualizar}><RefreshCw size={19} aria-hidden="true" className={carregando?'cv-mr-spin':undefined}/></button></header>
   <div className="cv-am-panel cv-mr-nomear">
    <div><h2>Nomear moderador</h2><p>Conta verificada · autenticação em duas etapas obrigatória</p></div>
    <form className="cv-mod-form" onSubmit={e=>{e.preventDefault();void alterar(email,true)}}>
     <input type="email" className="cv-mod-input" placeholder="E-mail da conta" aria-label="E-mail da conta" autoComplete="off" value={email} onChange={e=>setEmail(e.target.value)} required/>
     <button className="cv-mod-button cv-mod-primary" disabled={ocupado||!email.trim()}><UserPlus size={17} aria-hidden="true"/> Nomear</button>
    </form>
   </div>
   <section className="cv-am-panel cv-mr-list" aria-label="Equipe de moderação">
    <div className="cv-mr-list-head"><h2>Equipe de moderação</h2><span className="cv-am-count">{carregando?'Carregando':erro?'Indisponível':lista.length+' registros'}</span></div>
    <div className="cv-mr-filtros">
     <div className="cv-am-segments" aria-label="Filtrar moderadores">{([{id:'todos',texto:'Todos',n:lista.length},{id:'ativos',texto:'Ativos',n:ativos},{id:'removidos',texto:'Removidos',n:lista.length-ativos}] as const).map(i=><button key={i.id} type="button" aria-pressed={filtro===i.id} onClick={()=>setFiltro(i.id)}>{i.texto} <span className="cv-mr-num">{i.n}</span></button>)}</div>
     <label className="cv-mr-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Buscar moderador" placeholder="Nome, usuário ou e-mail" value={busca} onChange={e=>setBusca(e.target.value)}/></label>
    </div>
    {carregando?<div className="cv-mr-loading" role="status" aria-label="Carregando moderadores"><Skeleton className="h-16 w-full"/></div>:erro?<div className="cv-am-empty" role="alert"><p>Não foi possível carregar a lista.</p><button className="cv-mod-button" onClick={atualizar}>Tentar novamente</button></div>:!visiveis.length?<div className="cv-am-empty"><span className="cv-am-empty-icon"><ShieldCheck size={23}/></span><p>{lista.length?'Nenhum moderador neste filtro.':'Nenhum moderador nomeado.'}</p></div>:
     <ul className="cv-mr-rows">{visiveis.map(m=><li key={m.email} className="cv-mr-row">
      <FotoModerador key={m.perfil_id+':'+m.avatar_path} m={m}/>
      <div className="cv-mr-identity">
       <strong>{m.nome||m.email}{m.ativo&&<SeloVerificado nivel="moderador"/>}</strong>
       {m.nome&&<span>{m.username?'@'+m.username+' · ':''}{m.email}</span>}
       <small>{m.ativo&&!m.perfil_id?'Perfil ainda não configurado':m.ativo&&!m.publicado?'Perfil privado':'Atualizado em '+dataLocal.format(new Date(m.alterado_em))}</small>
      </div>
      <span className="cv-mr-status" data-ativo={m.ativo}><i aria-hidden="true"/>{m.ativo?'Ativo':'Removido'}</span>
      <div className="cv-mr-actions">
       {m.ativo&&m.publicado&&m.perfil_id&&<Link to={'/equipe/'+encodeURIComponent(m.perfil_id)} className="cv-am-icon" aria-label={'Ver perfil de '+(m.nome||m.email)} data-tooltip="Ver perfil"><ExternalLink size={18} aria-hidden="true"/></Link>}
       <button type="button" className={'cv-am-icon '+(m.ativo?'cv-am-danger':'cv-am-refresh')} disabled={ocupado} aria-label={(m.ativo?'Remover ':'Reativar ')+(m.nome||m.email)} data-tooltip={m.ativo?'Remover moderador':'Reativar moderador'} onClick={()=>void alterar(m.email,!m.ativo)}>{m.ativo?<ShieldMinus size={20} aria-hidden="true"/>:<UserPlus size={20} aria-hidden="true"/>}</button>
      </div>
     </li>)}</ul>}
   </section>
  </div></main>
 </div>
}

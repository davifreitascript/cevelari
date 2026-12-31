import { ShieldCheck, UserPlus } from 'lucide-react'
import '../styles/moderacao.css'
import {useEffect,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import {useAuth} from '../context/AuthContext'
import {useToast} from '../context/ToastContext'
import {supabase} from '../lib/supabase'
type M={email:string;ativo:boolean;alterado_em:string}
export default function AdminModeradores(){
 const {signOut}=useAuth(),navigate=useNavigate(),toast=useToast()
 const [lista,setLista]=useState<M[]>([]),[email,setEmail]=useState(''),[rev,setRev]=useState(0),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState(false)
 useEffect(()=>{let ativo=true;void (async()=>{try{const {data,error}=await supabase.rpc('moderadores_listar');if(error)throw error;if(ativo){setLista(data??[]);setErro(false)}}catch{if(ativo)setErro(true)}})();return()=>{ativo=false}},[rev])
 async function alterar(alvo:string,ativo:boolean){if(ocupado||!alvo.trim())return;if(!window.confirm((ativo?'Nomear ':'Remover ')+alvo+' como moderador?'))return;setOcupado(true);try{const {data,error}=await supabase.rpc('moderadores_alterar',{p_email:alvo,p_ativo:ativo});if(error||data!==true)throw error;toast('sucesso','Hierarquia atualizada.');setEmail('');setRev(x=>x+1)}catch{toast('erro','Não foi possível alterar. Verifique se a conta está verificada, aceitou os termos e não é administrativa.')}finally{setOcupado(false)}}
 return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row"><PainelSidebar area="admin" onLogout={async()=>{await signOut();navigate('/login',{replace:true})}}/><main className="cv-painel cv-moderacao flex-1 min-w-0"><div className="cv-mod-content"><header className="cv-mod-header"><h1>Moderadores</h1></header><p className="cv-mod-notice">Nomeie uma conta existente e verificada. A função exige autenticação em duas etapas.</p><form className="cv-mod-card cv-mod-form" onSubmit={e=>{e.preventDefault();void alterar(email,true)}}><input type="email" className="cv-mod-input" placeholder="E-mail da conta" aria-label="E-mail da conta" value={email} onChange={e=>setEmail(e.target.value)} required/><button className="cv-mod-button cv-mod-primary" disabled={ocupado}><UserPlus size={17} aria-hidden="true"/> Nomear</button></form>{erro?<p role="alert">Não foi possível carregar a lista.</p>:lista.length===0?<div className="cv-mod-vazio"><ShieldCheck size={28} aria-hidden="true"/><p>Nenhum moderador nomeado.</p></div>:lista.map(m=><article key={m.email} className="cv-mod-card flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><strong className="break-all">{m.email}</strong><p className="text-sm opacity-70">{m.ativo?'Ativo':'Removido'}</p></div><button className="cv-mod-button" disabled={ocupado} onClick={()=>void alterar(m.email,!m.ativo)}>{m.ativo?'Remover':'Reativar'}</button></article>)}</div></main></div>
}

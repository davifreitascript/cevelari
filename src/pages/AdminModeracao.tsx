import { useDialogo } from '../context/DialogoContext'
import { Images, Flag, List, History, RefreshCw, ShieldCheck, Info } from 'lucide-react'
import '../styles/moderacao.css'
import {useEffect,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import ModeradorSidebar from '../components/ModeradorSidebar'
import PainelSidebar from '../components/PainelSidebar'
import {useAuth} from '../context/AuthContext'
import {useToast} from '../context/ToastContext'
import {supabase} from '../lib/supabase'
import {decidirMidiaModeracao,type MidiaModeracao,type BucketModeracao} from '../lib/moderacaoPerfil'
const abas = [
 { id: 'midias', label: 'Imagens', Icone: Images },
 { id: 'denuncias', label: 'Denúncias', Icone: Flag },
 { id: 'termos', label: 'Palavras proibidas', Icone: List },
 { id: 'historico', label: 'Histórico', Icone: History },
] as const

function Vazio({texto}:{texto:string}) {
 return <div className="cv-mod-vazio"><ShieldCheck size={28} aria-hidden="true"/><p>{texto}</p></div>
}

type Midia=MidiaModeracao&{perfil_id:string;bucket:BucketModeracao}
type Denuncia={id:string;perfil_id:string;tipo:'formando'|'administrador';motivo:string;criado_em:string}
type Termo={id:string;termo:string;ativo:boolean}
type Dados={midias:Midia[];denuncias:Denuncia[];termos:Termo[]}
export default function AdminModeracao({moderador=false}:{moderador?:boolean}){
  const confirmarAcao = useDialogo()
 const {signOut}=useAuth()
 const navigate=useNavigate(),toast=useToast()
 const [dados,setDados]=useState<Dados|null>(null),[erro,setErro]=useState(false),[revisao,setRevisao]=useState(0)
 const [aba,setAba]=useState<'midias'|'denuncias'|'termos'|'historico'>('midias'),[termo,setTermo]=useState('')
 const [historico,setHistorico]=useState<{acao:string;perfil_id:string;criado_em:string}[]>([])
 useEffect(()=>{let ativo=true;void (async()=>{try{const {data,error}=await supabase.rpc('moderacao_historico');if(ativo&&!error)setHistorico(data??[])}catch{/* consulta opcional */}})();return()=>{ativo=false}},[revisao])
 const [ocupado,setOcupado]=useState(false),[previa,setPrevia]=useState<{id:string;url:string}|null>(null)
 useEffect(()=>{let ativo=true;void (async()=>{try{const {data,error}=await supabase.rpc('moderacao_admin_listar');if(error||!data)throw error;if(ativo){setDados(data as Dados);setErro(false)}}catch{if(ativo)setErro(true)}})();return()=>{ativo=false}},[revisao])
 async function executar(acao:()=>Promise<unknown>){
  if(ocupado)return
  setOcupado(true)
  try{await acao();setPrevia(null);setRevisao(n=>n+1);toast('sucesso','Moderação atualizada.')}
  catch{toast('erro','A operação não foi confirmada. Atualize a fila.')}
  finally{setOcupado(false)}
 }
 async function mostrar(m:Midia){
  if(ocupado)return
  setOcupado(true);setPrevia(null)
  try{const {data,error}=await supabase.storage.from('moderacao-perfis').createSignedUrl(m.bucket+'/'+m.caminho,60);if(error||!data)throw error;setPrevia({id:m.id,url:data.signedUrl})}catch{toast('erro','Imagem indisponível.')}finally{setOcupado(false)}
 }
 async function salvarTermo(t:string,ativo:boolean){await executar(async()=>{const {error}=await supabase.rpc('moderacao_admin_termo',{p_termo:t,p_ativo:ativo});if(error)throw error;setTermo('')})}
 async function encerrar(id:string){await executar(async()=>{const {data,error}=await supabase.rpc('moderacao_admin_encerrar',{p_id:id});if(error||data!==true)throw error})}
 return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">{moderador?<ModeradorSidebar/>:<PainelSidebar area="admin" onLogout={async()=>{await signOut();navigate('/login',{replace:true})}}/>}<main className="cv-painel cv-moderacao flex-1 min-w-0"><div className="cv-mod-content">
 <header className="cv-mod-header"><h1>Moderação</h1><button type="button" className="cv-mod-button" data-refresh onClick={()=>{setPrevia(null);setRevisao(n=>n+1)}}><RefreshCw size={17} aria-hidden="true"/> Atualizar</button></header>
 <nav className="cv-mod-tabs" aria-label="Seções da moderação">{abas.map(({id,label,Icone})=><button key={id} type="button" aria-pressed={aba===id} onClick={()=>{setPrevia(null);setAba(id)}}><Icone size={17} aria-hidden="true"/><span>{label}</span>{dados && (id==='midias'||id==='denuncias') && dados[id].length>0 && <small>{dados[id].length}</small>}</button>)}</nav>
 {erro?<p className="cv-mod-notice" role="alert">Não foi possível consultar a moderação.</p>:!dados?<p className="cv-mod-notice" role="status">Carregando…</p>:aba==='midias'?<section className="cv-mod-section space-y-3"><div className="cv-mod-notice"><Info size={19} aria-hidden="true"/><p>Imagens aguardam revisão privada. Não abra material possivelmente ilícito; siga o procedimento de segurança da administração.</p></div>{dados.midias.length===0?<Vazio texto="Nenhuma imagem pendente."/>:dados.midias.map(m=><article key={m.id} className="cv-mod-card space-y-3"><div><strong>{m.destino==='avatar'?'Foto de perfil':'Imagem de capa'}</strong><p className="text-sm opacity-70">{new Date(m.criado_em).toLocaleString('pt-BR')}</p></div>{previa?.id===m.id?<img src={previa.url} referrerPolicy="no-referrer" className="max-h-72 max-w-full w-auto rounded-lg object-contain" alt="Imagem enviada para revisão"/>:<button type="button" disabled={ocupado} className="cv-mod-button" onClick={()=>void mostrar(m)}>Mostrar imagem</button>}<div className="flex flex-wrap gap-2"><button type="button" disabled={ocupado||previa?.id!==m.id} className="cv-mod-button cv-mod-primary" onClick={()=>void executar(()=>decidirMidiaModeracao(m.id,true))}>Aprovar</button><button type="button" disabled={ocupado} className="cv-mod-button" onClick={()=>void executar(()=>decidirMidiaModeracao(m.id,false))}>Rejeitar</button></div></article>)}</section>:aba==='denuncias'?<section className="space-y-3">{dados.denuncias.length===0?<Vazio texto="Nenhuma denúncia pendente."/>:dados.denuncias.map(d=><article key={d.id} className="cv-mod-card space-y-3"><strong>{d.motivo}</strong><p className="text-xs break-all">Perfil: {d.perfil_id}</p><div className="flex flex-wrap gap-2"><Link className="cv-mod-button" to={(d.tipo==='administrador'?'/equipe/':'/formandos/')+d.perfil_id}>Ver perfil</Link><button type="button" className="cv-mod-button" disabled={ocupado} onClick={()=>void encerrar(d.id)}>Encerrar revisão</button><button type="button" disabled={ocupado} className="cv-mod-button" onClick={async()=>{if(await confirmarAcao({ titulo: 'Emitir advertência?', mensagem: 'Emitir advertência e encerrar a denúncia?', acao: 'Emitir advertência', tom: 'perigo' }))void executar(async()=>{const {data,error}=await supabase.rpc('moderacao_advertir',{p_id:d.id});if(error||data!==true)throw error})}}>Advertir</button></div></article>)}</section>:aba==='historico'?<section className="space-y-3">{historico.length?historico.map((h,i)=><article key={i} className="cv-mod-card"><strong>{h.acao}</strong><p className="text-sm">{new Date(h.criado_em).toLocaleString('pt-BR')}</p></article>):<Vazio texto="Nenhuma ação registrada."/>}</section>:<section className="space-y-3">{!moderador&&<form className="cv-mod-form" onSubmit={e=>{e.preventDefault();void salvarTermo(termo,true)}}><input className="cv-mod-input" placeholder="Palavra ou expressão" aria-label="Palavra ou expressão proibida" maxLength={60} minLength={3} value={termo} required onChange={e=>setTermo(e.target.value)}/><button className="cv-mod-button cv-mod-primary" disabled={ocupado}>Adicionar</button></form>}<ul className="space-y-2">{dados.termos.map(t=><li key={t.id} className="cv-mod-card flex flex-wrap items-center justify-between gap-3"><span>{t.termo}</span>{moderador?<span>{t.ativo?'Ativo':'Inativo'}</span>:<button type="button" disabled={ocupado} className="cv-mod-button" onClick={()=>void salvarTermo(t.termo,!t.ativo)}>{t.ativo?'Desativar':'Ativar'}</button>}</li>)}</ul></section>}
 </div></main></div>
}

import {useEffect,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import ModeradorSidebar from '../components/ModeradorSidebar'
import PainelSidebar from '../components/PainelSidebar'
import {useAuth} from '../context/AuthContext'
import {useToast} from '../context/ToastContext'
import {supabase} from '../lib/supabase'
import {decidirMidiaModeracao,type MidiaModeracao,type BucketModeracao} from '../lib/moderacaoPerfil'
type Midia=MidiaModeracao&{perfil_id:string;bucket:BucketModeracao}
type Denuncia={id:string;perfil_id:string;tipo:'formando'|'administrador';motivo:string;criado_em:string}
type Termo={id:string;termo:string;ativo:boolean}
type Dados={midias:Midia[];denuncias:Denuncia[];termos:Termo[]}
export default function AdminModeracao({moderador=false}:{moderador?:boolean}){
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
 return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">{moderador?<ModeradorSidebar/>:<PainelSidebar area="admin" onLogout={async()=>{await signOut();navigate('/login',{replace:true})}}/>}<main className="cv-painel flex-1 min-w-0 p-5 sm:p-8"><div className="mx-auto max-w-5xl space-y-5">
 <header className="flex flex-wrap justify-between gap-3 items-center"><h1 className="text-2xl font-semibold">Moderação</h1><button type="button" className="cf-botao" onClick={()=>{setPrevia(null);setRevisao(n=>n+1)}}>Atualizar</button></header>
 <nav className="flex flex-wrap gap-2" aria-label="Seções da moderação">{(['midias','denuncias','termos','historico'] as const).map(a=><button key={a} type="button" aria-pressed={aba===a} className={'cf-botao '+(aba===a?'cf-botao-principal':'')} onClick={()=>{setPrevia(null);setAba(a)}}>{a==='midias'?'Imagens':a==='denuncias'?'Denúncias' :a==='termos'?'Palavras proibidas':'Histórico'}</button>)}</nav>
 {erro?<p role="alert">Não foi possível consultar a moderação.</p>:!dados?<p role="status">Carregando…</p>:aba==='midias'?<section className="space-y-3"><p>Imagens aguardam revisão privada. Não abra material possivelmente ilícito; siga o procedimento de segurança da administração.</p>{dados.midias.length===0?<p>Nenhuma imagem pendente.</p>:dados.midias.map(m=><article key={m.id} className="rounded-xl border border-[#a1844f]/30 p-4 space-y-3"><div><strong>{m.destino==='avatar'?'Foto de perfil':'Imagem de capa'}</strong><p className="text-sm opacity-70">{new Date(m.criado_em).toLocaleString('pt-BR')}</p></div>{previa?.id===m.id?<img src={previa.url} referrerPolicy="no-referrer" className="max-h-72 w-auto rounded-lg object-contain" alt="Imagem enviada para revisão"/>:<button type="button" disabled={ocupado} className="cf-botao" onClick={()=>void mostrar(m)}>Mostrar imagem</button>}<div className="flex flex-wrap gap-2"><button type="button" disabled={ocupado||previa?.id!==m.id} className="cf-botao cf-botao-principal" onClick={()=>void executar(()=>decidirMidiaModeracao(m.id,true))}>Aprovar</button><button type="button" disabled={ocupado} className="cf-botao" onClick={()=>void executar(()=>decidirMidiaModeracao(m.id,false))}>Rejeitar</button></div></article>)}</section>:aba==='denuncias'?<section className="space-y-3">{dados.denuncias.length===0?<p>Nenhuma denúncia pendente.</p>:dados.denuncias.map(d=><article key={d.id} className="rounded-xl border border-[#a1844f]/30 p-4 space-y-3"><strong>{d.motivo}</strong><p className="text-xs break-all">Perfil: {d.perfil_id}</p><div className="flex flex-wrap gap-2"><Link className="cf-botao" to={(d.tipo==='administrador'?'/equipe/':'/formandos/')+d.perfil_id}>Ver perfil</Link><button type="button" className="cf-botao" disabled={ocupado} onClick={()=>void encerrar(d.id)}>Encerrar revisão</button><button type="button" disabled={ocupado} className="cf-botao" onClick={()=>{if(window.confirm('Emitir advertência e encerrar a denúncia?'))void executar(async()=>{const {data,error}=await supabase.rpc('moderacao_advertir',{p_id:d.id});if(error||data!==true)throw error})}}>Advertir</button></div></article>)}</section>:aba==='historico'?<section className="space-y-3">{historico.length?historico.map((h,i)=><article key={i} className="rounded-lg border p-3"><strong>{h.acao}</strong><p className="text-sm">{new Date(h.criado_em).toLocaleString('pt-BR')}</p></article>):<p>Nenhuma ação registrada.</p>}</section>:<section className="space-y-3">{!moderador&&<form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void salvarTermo(termo,true)}}><input className="flex-1 min-w-0 border border-[#a1844f]/40 rounded-lg p-3 bg-transparent" aria-label="Palavra ou expressão proibida" maxLength={60} minLength={3} value={termo} required onChange={e=>setTermo(e.target.value)}/><button className="cf-botao cf-botao-principal" disabled={ocupado}>Adicionar</button></form>}<ul className="space-y-2">{dados.termos.map(t=><li key={t.id} className="flex justify-between gap-3 rounded-lg p-3 border border-[#a1844f]/30"><span>{t.termo}</span>{moderador?<span>{t.ativo?'Ativo':'Inativo'}</span>:<button type="button" disabled={ocupado} className="underline" onClick={()=>void salvarTermo(t.termo,!t.ativo)}>{t.ativo?'Desativar':'Ativar'}</button>}</li>)}</ul></section>}
 </div></main></div>
}

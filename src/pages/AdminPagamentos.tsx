import { useDialogo } from '../context/DialogoContext'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminRevisoesPix from '../components/AdminRevisoesPix'
import MercadoPagoResumo from '../components/MercadoPagoResumo'
import MercadoPagoPiloto from '../components/MercadoPagoPiloto'
import PainelSidebar from '../components/PainelSidebar'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import './AdminNotificacoes.css'

type Registro = { id:string; arquivo:string; decisao:string; formando_nome:string; nome_contribuinte:string; presente_titulo:string; valor_centavos:number; ambiente:string; criado_em:string; decidido_em:string|null; motivo:string|null; status:string; cancelado:boolean; referencia_bancaria:string|null; txid:string; titular:string; chave_mascarada:string; decidido_por:string|null }
const moeda = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
const estados:Record<string,string> = {pendente:'Pendente',aprovado:'Aprovado',rejeitado:'Rejeitado'}
function Central(){
  const confirmarAcao = useDialogo()
 const [lista,setLista]=useState<Registro[]>([])
 const [filtro,setFiltro]=useState('pendente')
 const [pagina,setPagina]=useState(0)
 const [versao,setVersao]=useState(0)
 const [carregando,setCarregando]=useState(true)
 const [erro,setErro]=useState('')
 const [selecionado,setSelecionado]=useState<Registro|null>(null)
 const [referencia,setReferencia]=useState('')
 const [motivo,setMotivo]=useState('')
 const [ocupado,setOcupado]=useState(false)
 const [conferido,setConferido]=useState(false)
 const lock=useRef(false)
 useEffect(()=>{
 let ativo=true
 const timer=window.setTimeout(async()=>{
 setCarregando(true);setErro('')
 const {data,error}=await supabase.rpc('listar_comprovantes_pix_admin',{p_pagina:pagina,p_decisao:filtro})
 if(!ativo)return
 setLista(error?[]:data as Registro[]);setErro(error?'Não foi possível consultar pagamentos.':'');setCarregando(false)
 },0)
 return ()=>{ativo=false;window.clearTimeout(timer)}
 },[pagina,filtro,versao])
 async function baixar(r:Registro){
 setErro('')
 const {data,error}=await supabase.storage.from('pix-comprovantes').download(r.arquivo)
 if(error||!data){setErro('Não foi possível baixar o comprovante.');return}
 const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
 const a=document.createElement('a');a.href=url;a.download='comprovante-'+r.id+'.'+r.arquivo.split('.').pop();a.click()
 window.setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 async function decidir(aprovar:boolean){
 if(!selecionado||lock.current||(aprovar&&!conferido))return
 if(!(await confirmarAcao({ titulo: aprovar?'Aprovar comprovante?':'Rejeitar comprovante?', mensagem: aprovar?'Confirma que verificou o crédito bancário, valor e destinatário?':'Rejeitar este comprovante?', acao: aprovar?'Aprovar comprovante':'Rejeitar comprovante', tom: aprovar ? 'aviso' : 'perigo' })))return
 if(lock.current)return
 lock.current=true;setOcupado(true);setErro('')
 try{
 const {error}=await supabase.rpc('decidir_comprovante_pix',{p_comprovante:selecionado.id,p_aprovar:aprovar,p_referencia:referencia.trim()||null,p_motivo:motivo.trim()||null})
 if(error){setErro('Não foi possível registrar a decisão. Confira os dados e atualize a lista.');return}
 setSelecionado(null);setVersao(v=>v+1)
 }catch{setErro('Falha de conexão. Atualize a lista antes de tentar novamente.')}finally{lock.current=false;setOcupado(false)}
 }
 return <div className="cv-notificacoes space-y-4">
 <h1 className="text-2xl font-semibold">Central de pagamentos</h1>
 <MercadoPagoPiloto />
 <MercadoPagoResumo admin />
 <AdminRevisoesPix />
 <p>Analise comprovantes Pix direto. O arquivo por si só não comprova o crédito bancário.</p>
 <div className="cv-notif-card space-y-3">
 <label className="cv-notif-fields">Situação<select disabled={ocupado} value={filtro} onChange={e=>{setFiltro(e.target.value);setPagina(0);setSelecionado(null)}}><option value="pendente">Pendentes</option><option value="aprovado">Aprovados</option><option value="rejeitado">Rejeitados</option><option value="todos">Todos</option></select></label>
 <button className="cv-notif-secondary" disabled={ocupado||carregando} onClick={()=>setVersao(v=>v+1)}>Atualizar</button>
 {erro&&<p role="alert">{erro}</p>}
 {carregando?<p role="status">Carregando…</p>:lista.length===0?<p>Nenhum comprovante encontrado.</p>:lista.map(r=><article key={r.id} className="cv-notif-card space-y-2">
 <div className="flex flex-wrap justify-between gap-2"><strong>{r.formando_nome} · {moeda.format(r.valor_centavos/100)}</strong><span>{estados[r.decisao]}{r.cancelado?' · Cancelado':''} · {r.ambiente}</span></div>
 <p>{r.nome_contribuinte} · {r.presente_titulo}</p><p>TXID: <code>{r.txid}</code></p><p>Recebedor: {r.titular} · {r.chave_mascarada}</p><small>{new Date(r.criado_em).toLocaleString('pt-BR')}</small>
 {r.decidido_em&&<p>Decisão em {new Date(r.decidido_em).toLocaleString('pt-BR')} · Administrador: {r.decidido_por}</p>}{r.motivo&&<p>Motivo: {r.motivo}</p>}{r.referencia_bancaria&&<p>Referência: {r.referencia_bancaria}</p>}
 <div className="flex flex-wrap gap-2"><button className="cv-notif-secondary" onClick={()=>void baixar(r)}>Baixar comprovante</button>
 {r.decisao==='pendente'&&!r.cancelado&&r.status==='aguardando_pagamento'&&<button className="cv-notif-primary" disabled={ocupado} onClick={()=>{setSelecionado(r);setReferencia('');setMotivo('');setConferido(false)}}>Analisar</button>}</div>
 {selecionado?.id===r.id&&<div className="cv-notif-fields">
 <label><input type="checkbox" checked={conferido} onChange={e=>setConferido(e.target.checked)} disabled={ocupado}/> Conferi o crédito real na conta do recebedor, o valor e a referência bancária. O comprovante isolado não basta.</label>
 <label>{r.ambiente==='teste'?'Identificador de simulação':'EndToEndId bancário'}<input value={referencia} maxLength={46} onChange={e=>setReferencia(e.target.value)}/></label>
 <label>Justificativa<textarea value={motivo} maxLength={500} onChange={e=>setMotivo(e.target.value)}/></label>
 <div className="flex flex-wrap gap-2"><button className="cv-notif-primary" disabled={ocupado||!conferido||!(r.ambiente==='teste'?/^TESTE-[A-Za-z0-9]{8,40}$/:/^E[A-Za-z0-9]{31}$/).test(referencia.trim())} onClick={()=>void decidir(true)}>Aprovar</button><button className="cv-notif-secondary" disabled={ocupado||!motivo.trim()} onClick={()=>void decidir(false)}>Rejeitar</button><button className="cv-notif-secondary" disabled={ocupado} onClick={()=>setSelecionado(null)}>Voltar</button></div></div>}
 </article>)}
 <div className="flex gap-3"><button className="cv-notif-secondary" disabled={pagina===0||carregando||ocupado} onClick={()=>{setPagina(p=>p-1);setSelecionado(null)}}>Anterior</button><span>Página {pagina+1}</span><button className="cv-notif-secondary" disabled={lista.length<25||carregando||ocupado} onClick={()=>{setPagina(p=>p+1);setSelecionado(null)}}>Próxima</button></div>
 </div></div>
}
export default function AdminPagamentos(){
 const {session,signOut,mfaConfigurado,mfaVerificado}=useAuth()
 return <div className="flex min-h-screen flex-col bg-[#111] text-white md:flex-row"><PainelSidebar area="admin" onLogout={signOut}/><main className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">{mfaConfigurado&&mfaVerificado?<Central key={session?.user.id}/>:<Link to={mfaConfigurado?'/verificar-2fa':'/configurar-2fa'}>Verificar segurança para acessar pagamentos</Link>}</main></div>
}

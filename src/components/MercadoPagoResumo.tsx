import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'

type Resumo={aprovado_centavos:number;pendente_centavos:number;disputa_centavos:number;reembolsado_centavos:number;comissao_prevista_centavos:number;divergencias:number;total:number}
type Registro={id:string;formando:string;presente:string;status:string;valor_centavos:number;comissao_centavos:number;reembolsado_centavos:number;motivo_conciliacao:string|null}
const moeda=(c:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100)
const estados:Record<string,string>={pago:'Aprovado',aguardando_pagamento:'Aguardando pagamento',em_processamento:'Criação não confirmada',em_revisao:'Em revisão',em_disputa:'Em disputa',reembolso_parcial:'Reembolso parcial',reembolsado:'Reembolsado',cancelado:'Cancelado',expirado:'Expirado'}
export default function MercadoPagoResumo({admin=false}:{admin?:boolean}){
 const [resumo,setResumo]=useState<Resumo|null>(null),[registros,setRegistros]=useState<Registro[]>([]),[pagina,setPagina]=useState(0),[versao,setVersao]=useState(0),[erro,setErro]=useState(''),[carregando,setCarregando]=useState(true)
 const producao=import.meta.env.VITE_SUPABASE_URL==='https://gspxzzwlpbubbzhxhfpi.supabase.co'
 useEffect(()=>{
  if(!producao)return
  let ativo=true
  const timer=window.setTimeout(async()=>{
   setCarregando(true);setErro('')
   try{
    const r=admin?await supabase.rpc('mp_marketplace_admin_resumo',{p_pagina:pagina}):await supabase.rpc('mp_marketplace_meu_resumo')
    if(!ativo)return
    if(r.error||!r.data)throw new Error()
    setResumo(admin?r.data.resumo:r.data);setRegistros(admin&&Array.isArray(r.data.registros)?r.data.registros:[])
   }catch{if(ativo){setResumo(null);setRegistros([]);setErro('Não foi possível consultar os recebimentos Mercado Pago.')}}
   finally{if(ativo)setCarregando(false)}
  },0)
  return()=>{ativo=false;window.clearTimeout(timer)}
 },[admin,pagina,versao,producao])
 if(!producao)return null
 return <section className={admin?'cv-notif-card space-y-4':'cv-receb-pix-panel space-y-4'} aria-label="Resumo financeiro Mercado Pago">
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Recebimentos Mercado Pago</h2><button type="button" className={admin?'cv-notif-secondary':'cv-receb-pix-button'} disabled={carregando} onClick={()=>setVersao(v=>v+1)}>Atualizar</button></div>
  {carregando?<p role="status">Carregando valores…</p>:erro?<p role="alert">{erro}</p>:resumo&&<>
   <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {([['Aprovado (bruto após devoluções)',resumo.aprovado_centavos],['Pendente',resumo.pendente_centavos],['Em disputa',resumo.disputa_centavos],['Reembolsado',resumo.reembolsado_centavos],['Comissão nominal de pagamentos aprovados',resumo.comissao_prevista_centavos]] as [string,number][]).map(([label,val])=><div key={label} className="rounded-lg border border-current/15 p-3"><dt className="text-sm opacity-75">{label}</dt><dd className="mt-2 text-lg font-semibold tabular-nums">{moeda(val)}</dd></div>)}
   </dl>
   <p className="text-sm opacity-75">Valores de contribuições, não saldo disponível para saque. Tarifas e liberação de recursos devem ser conferidas na conta Mercado Pago.</p>
   {resumo.divergencias>0&&<p role="status">{resumo.divergencias} contribuição(ões) com divergência ou falha de conciliação.</p>}
   {admin&&<><h3 className="font-semibold">Transações</h3>{registros.length===0?<p>Nenhuma transação nesta página.</p>:registros.map(r=><article key={r.id} className="cv-notif-card space-y-1 break-words"><strong>{r.formando} · {moeda(r.valor_centavos)}</strong><p>{r.presente} · {estados[r.status]??'Em revisão'}</p><p className="text-sm">Comissão nominal: {moeda(r.comissao_centavos)} · Devolvido: {moeda(r.reembolsado_centavos)}</p>{r.motivo_conciliacao&&<p className="text-sm">Conciliação requer atenção.</p>}</article>)}<div className="flex gap-3"><button className="cv-notif-secondary" disabled={pagina===0||carregando} onClick={()=>setPagina(p=>p-1)}>Anterior</button><span>Página {pagina+1}</span><button className="cv-notif-secondary" disabled={registros.length<25||carregando} onClick={()=>setPagina(p=>p+1)}>Próxima</button></div></>}
  </>}
 </section>
}

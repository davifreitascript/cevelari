import { useEffect,useRef,useState,type FormEvent } from 'react'
import TurnstilePix from './TurnstilePix'
import AceiteMarketplace from './AceiteMarketplace'
import { supabase } from '../lib/supabase'

import type { ContribuicaoPix } from '../types/pagamento'

import { checkoutMarketplaceTeste, VERSAO_MARKETPLACE } from '../lib/mercadoPagoMarketplace'

type Props={presenteId:string;valorCentavos:number;ambiente:'teste'|'producao'|'desativado';onRegistrada:(pix:ContribuicaoPix)=>void;onBloqueioAlterado:(bloqueado:boolean)=>void}
export default function CheckoutMercadoPagoTeste({presenteId,valorCentavos,onRegistrada,onBloqueioAlterado}:Props){
 const [nome,setNome]=useState(''),[aceite,setAceite]=useState(false),[captcha,setCaptcha]=useState(''),[reset,setReset]=useState(0),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState(''),[referencia,setReferencia]=useState('')
 const trava=useRef(false)
 const [taxa,setTaxa]=useState<number|null>(null)
 useEffect(()=>{
  let ativo=true
  void supabase.functions.invoke('mp-marketplace-checkout',{body:{acao:'disponibilidade',presente_id:presenteId}}).then(({data,error})=>{
   if(ativo)setTaxa(!error&&data?.disponivel===true&&typeof data.percentual_comissao==='number'&&data.percentual_comissao>=3&&data.percentual_comissao<=7?data.percentual_comissao:null)
  }).catch(()=>{if(ativo)setTaxa(null)})
  return ()=>{ativo=false}
 },[presenteId])
 async function enviar(event:FormEvent){
  event.preventDefault()
  if(!checkoutMarketplaceTeste||trava.current||referencia||taxa===null||!aceite||!captcha||!nome.trim()||valorCentavos<500||valorCentavos>500000)return
  trava.current=true;setOcupado(true);onBloqueioAlterado(true);setErro('')
  let id=''
  try{
   // Preserva a mesma tentativa e token até a confirmação.
   const chave='mp-marketplace:tentativa:'+presenteId
   const assinatura=JSON.stringify({valorCentavos,nome:nome.trim(),versao:VERSAO_MARKETPLACE,taxa})
   const anterior=JSON.parse(sessionStorage.getItem(chave)??'null')
   if(anterior && anterior.assinatura!==assinatura)throw new Error('tentativa')
   const token=anterior?.token??Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
   id=anterior?.id??crypto.randomUUID()
   sessionStorage.setItem(chave,JSON.stringify({id,token,assinatura}))
   sessionStorage.setItem('pix:token:'+id,token)
   const {data,error}=await supabase.functions.invoke('mp-marketplace-checkout',{body:{acao:'criar',contribuicao_id:id,presente_id:presenteId,valor_centavos:valorCentavos,nome:nome.trim(),recuperacao_token:token,aceite_legal:aceite,termos_versao:VERSAO_MARKETPLACE,privacidade_versao:VERSAO_MARKETPLACE,percentual_comissao:taxa,turnstile_token:captcha}})
   if(error||data?.sucesso!==true||data.metodo!=='mercado_pago'||data.ambiente!=='teste'||data.contribuicao_id!==id||data.status!=='aguardando_pagamento'||typeof data.qr_code!=='string'||!data.qr_code||typeof data.valor!=='string'||Math.round(Number(data.valor)*100)!==valorCentavos)throw new Error()
   sessionStorage.removeItem(chave)
   onRegistrada({contribuicao_id:id,metodo:'mercado_pago',ambiente:'teste',status:'aguardando_pagamento',valor:data.valor,qr_code:data.qr_code,qr_code_base64:null,pix_expira_em:data.pix_expira_em})
  }catch{
   if(id){setReferencia(id);setErro('Não foi possível confirmar a geração. Consulte a mesma tentativa.')}
   else {setErro('Não foi possível preparar a solicitação.');onBloqueioAlterado(false)}
  }finally{trava.current=false;setOcupado(false);setCaptcha('');setReset(x=>x+1)}
 }
 return <form onSubmit={enviar} className="mt-5 space-y-4">
  <p className="text-sm font-medium">Mercado Pago — ambiente de teste. Não realize pagamentos reais.</p>
  <fieldset disabled={ocupado||Boolean(referencia)} className="space-y-4">
   <label className="block text-sm">Seu nome<input required maxLength={120} autoComplete="name" value={nome} onChange={e=>setNome(e.target.value)} className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2"/></label>
   <p className="text-sm">{taxa===null?'Comissão indisponível.':`Comissão Celevari: ${taxa.toLocaleString('pt-BR')}% (${(Math.floor((valorCentavos*Math.round(taxa*100)+5000)/10000)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}), deduzida do valor bruto do formando, além de eventuais tarifas do provedor.`}</p>
   <AceiteMarketplace checked={aceite} onChange={setAceite} disabled={ocupado||Boolean(referencia)}/>
   {!referencia&&<TurnstilePix onToken={setCaptcha} reset={reset}/>}
   <button type="submit" disabled={taxa===null||!aceite||!captcha} className="w-full rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white disabled:opacity-50">{ocupado?'Gerando Pix…':'Gerar Pix de teste'}</button>
  </fieldset>
  {erro&&<p role="alert" className="text-sm text-red-700">{erro}</p>}
  {referencia&&<a href={'/presentes?metodo=mercado_pago&contribuicao='+encodeURIComponent(referencia)} className="text-sm underline">Consultar tentativa</a>}
 </form>
}

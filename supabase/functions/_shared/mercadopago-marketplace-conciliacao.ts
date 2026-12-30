export const pagamentoId=/^[1-9][0-9]{0,14}$/
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export interface Trabalho {id:string;lease:string;vendedor_id:string;pagamento_id:string|null;valor_centavos:number;comissao_centavos:number;access_token:string}
export type Motivo='conta_invalida'|'consulta_indisponivel'|'nao_localizado'|'divergencia'|'estado_desconhecido'
export type Resultado={ok:false;motivo:Motivo}|{ok:true;pagamento:string;status:string;atualizado:string;reembolso:number;qr:string|null;expira:string|null}
const falha=(motivo:Motivo):Resultado=>({ok:false,motivo})
const centavos=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<0.00001?Math.round(n*100):null
const idTexto=(v:unknown)=>typeof v==='string'&&pagamentoId.test(v)?v:typeof v==='number'&&Number.isSafeInteger(v)&&pagamentoId.test(String(v))?String(v):''
const data=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null

// Classificação baseada somente no GET autenticado, nunca no corpo do webhook.
export function classificarMarketplace(p:Record<string,unknown>,x:Trabalho):Resultado {
 const id=idTexto(p.id),atualizado=data(p.date_last_updated)
 if(!id||!atualizado||(x.pagamento_id!==null&&id!==x.pagamento_id)||p.live_mode!==false||idTexto(p.collector_id)!==x.vendedor_id||p.external_reference!==x.id||p.currency_id!=='BRL'||p.payment_method_id!=='pix'||centavos(p.transaction_amount)!==x.valor_centavos||centavos(p.application_fee)!==x.comissao_centavos)return falha('divergencia')
 const refund=centavos(p.transaction_amount_refunded)
 if(refund===null||refund<0||refund>x.valor_centavos)return falha('divergencia')
 let status:string
 if(p.status==='refunded'&&refund===x.valor_centavos)status='reembolsado'
 else if(p.status==='charged_back'||p.status==='in_mediation')status='em_disputa'
 else if(p.status==='approved'&&p.status_detail==='accredited'&&refund===0)status='pago'
 else if(p.status==='approved'&&refund>0&&refund<x.valor_centavos)status='reembolso_parcial'
 else if((p.status==='cancelled'||p.status==='rejected')&&refund===0)status='cancelado'
 else if(p.status==='pending'&&refund===0)status='aguardando_pagamento'
 else if(p.status==='in_process'||p.status==='authorized')status='em_revisao'
 else return falha('estado_desconhecido')
 const trans=(p.point_of_interaction as {transaction_data?:{qr_code?:unknown}}|undefined)?.transaction_data
 const qr=typeof trans?.qr_code==='string'&&trans.qr_code.length>0&&trans.qr_code.length<=2048?trans.qr_code:null
 const expira=data(p.date_of_expiration)
 if(status==='aguardando_pagamento'&&(!qr||!expira))return falha('divergencia')
 return {ok:true,pagamento:id,status,atualizado,reembolso:refund,qr:status==='aguardando_pagamento'?qr:null,expira}
}

export async function consultarMarketplace(x:Trabalho,enviar:typeof fetch):Promise<Resultado>{
 if(!uuid.test(x.id)||!uuid.test(x.lease)||!pagamentoId.test(x.vendedor_id)||typeof x.access_token!=='string'||!/^APP_USR-\S+$/.test(x.access_token)||!Number.isInteger(x.valor_centavos)||x.valor_centavos<500||x.valor_centavos>500000||!Number.isInteger(x.comissao_centavos)||x.comissao_centavos<=0||x.comissao_centavos>=x.valor_centavos)return falha('divergencia')
 const headers={Authorization:'Bearer '+x.access_token,Accept:'application/json'}
 const get=(u:string)=>enviar(u,{method:'GET',headers,signal:AbortSignal.timeout(5000)})
 try{
  const perfil=await get('https://api.mercadolibre.com/users/me')
  if(!perfil.ok)return falha('consulta_indisponivel')
  const u=await perfil.json()
  if(idTexto(u.id)!==x.vendedor_id||u.site_id!=='MLB'||!Array.isArray(u.tags)||!u.tags.includes('test_user'))return falha('conta_invalida')
  let id=x.pagamento_id
  if(id===null){
   const query=new URLSearchParams({sort:'date_created',criteria:'desc',external_reference:x.id,limit:'2'})
   const r=await get('https://api.mercadopago.com/v1/payments/search?'+query)
   if(!r.ok)return falha('consulta_indisponivel')
   const d=await r.json()
   if(!Array.isArray(d.results)||!Number.isInteger(d.paging?.total))return falha('divergencia')
   if(d.paging.total===0&&d.results.length===0)return falha('nao_localizado')
   if(d.paging.total!==1||d.results.length!==1||d.results[0]?.external_reference!==x.id)return falha('divergencia')
   id=idTexto(d.results[0].id)
  }
  if(!id||!pagamentoId.test(id))return falha('divergencia')
  const r=await get('https://api.mercadopago.com/v1/payments/'+id)
  if(!r.ok)return falha('consulta_indisponivel')
  const p=await r.json()
  if(!p||typeof p!=='object'||idTexto(p.id)!==id)return falha('divergencia')
  return classificarMarketplace(p,x)
 }catch{return falha('consulta_indisponivel')}
}
export async function validarWebhookMarketplace(req:Request,secret:string,agora=Date.now()):Promise<string|null>{
 if(req.method!=='POST'||!secret)return null
 const url=new URL(req.url),ids=url.searchParams.getAll('data.id'),reqId=req.headers.get('x-request-id')??'',sig=req.headers.get('x-signature')??''
 if(ids.length!==1||!pagamentoId.test(ids[0])||! /^[A-Za-z0-9_-]{1,128}$/.test(reqId)||sig.length>256)return null
 const campos=new URLSearchParams(sig.replaceAll(',','&').replaceAll(' ',''))
 const ts=campos.get('ts')??'',v1=campos.get('v1')??''
 if(campos.getAll('ts').length!==1||campos.getAll('v1').length!==1||! /^\d{10}(?:\d{3})?$/.test(ts)||! /^[a-f0-9]{64}$/i.test(v1))return null
 const tempo=Number(ts)*(ts.length===10?1000:1)
 if(tempo<agora-10*60*1000||tempo>agora+5*60*1000)return null
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 const valido=await crypto.subtle.verify('HMAC',key,Uint8Array.from(v1.match(/../g)!,b=>parseInt(b,16)),enc.encode('id:'+ids[0]+';request-id:'+reqId+';ts:'+ts+';'))
 if(!valido)return null
 const body=await req.json().catch(()=>null)
 return body?.type==='payment'&&body.live_mode===false&&idTexto(body.data?.id)===ids[0]?ids[0]:null
}

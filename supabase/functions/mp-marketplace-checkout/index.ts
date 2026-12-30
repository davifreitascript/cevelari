import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
import {validarTurnstilePix} from '../_shared/turnstile-pix.ts'
const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const moeda=(c:number)=>(c/100).toFixed(2)
Deno.serve(async req=>{
 const origem=req.headers.get('origin')??''
 if(!['https://celevari.com.br','https://celevari.vercel.app','http://localhost:5173'].includes(origem))return Response.json({erro:'Origem inválida'},{status:403})
 const headers={'Access-Control-Allow-Origin':origem,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
 const resp=(status:number,b:unknown)=>Response.json(b,{status,headers})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST')return resp(405,{erro:'Método inválido'})
 if(Deno.env.get('SUPABASE_URL')!==projeto||Deno.env.get('MP_MARKETPLACE_CHECKOUT_TESTE')!=='true')return resp(503,{erro:'Checkout em preparação',sem_registro:true})
 const email=Deno.env.get('MP_SPLIT_TESTE_COMPRADOR_EMAIL')??''
 if(!/^[a-z0-9._%+-]{1,64}@testuser\.com$/i.test(email))return resp(503,{erro:'Comprador de teste indisponível',sem_registro:true})
 try{
  const b=await req.json()
  const db=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  if(b?.acao==='disponibilidade'){
   if(typeof b.presente_id!=='string'||!uuid.test(b.presente_id))return resp(400,{erro:'Presente inválido'})
   const d=await db.rpc('mp_marketplace_disponibilidade',{p_presente:b.presente_id})
   return resp(200,{disponivel:!d.error&&d.data===true})
  }
  if(typeof b?.contribuicao_id!=='string'||!uuid.test(b.contribuicao_id)||typeof b.recuperacao_token!=='string'||! /^[a-f0-9]{64}$/.test(b.recuperacao_token))return resp(400,{erro:'Solicitação inválida'})
  const id=b.contribuicao_id,hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.recuperacao_token))),x=>x.toString(16).padStart(2,'0')).join('')
  const consulta=async()=>db.rpc('mp_marketplace_consultar',{p_id:id,p_hash:hash}).maybeSingle()
  const obterPerfil=async(token:string,vendedor:string)=>{
   if(!/^APP_USR-\S+$/.test(token))return false
   const r=await fetch('https://api.mercadolibre.com/users/me',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)})
   if(!r.ok)return false
   const u=await r.json()
   return String(u.id)===vendedor&&u.site_id==='MLB'&&Array.isArray(u.tags)&&u.tags.includes('test_user')
  }
  const compat=(p:Record<string,unknown>,vendedor:string,valor:number,fee:number)=>p.live_mode===false&&String(p.collector_id)===vendedor&&p.external_reference===id&&p.currency_id==='BRL'&&p.payment_method_id==='pix'&&p.transaction_amount===valor/100&&p.application_fee===fee/100&&/^[1-9][0-9]{0,14}$/.test(String(p.id))
  const exibir=(x:Record<string,unknown>)=>({sucesso:true,metodo:'mercado_pago',ambiente:'teste',contribuicao_id:id,status:x.status,valor:moeda(Number(x.valor_centavos)),pix_copia_cola:x.status==='aguardando_pagamento'?x.qr_code:null,qr_code:x.status==='aguardando_pagamento'?x.qr_code:null,qr_code_base64:null,pix_expira_em:x.expira_em,presente_titulo:x.presente_titulo,formando_nome:x.formando_nome})
  if(b.acao==='consultar'){
   const q=await consulta()
   if(q.error||!q.data)return resp(404,{erro:'Contribuição não localizada'})
   const x=q.data
   if(x.pagamento_id && ['aguardando_pagamento','pago'].includes(x.status)){
    if(!await obterPerfil(x.access_token,x.vendedor_id))return resp(503,{erro:'Consulta indisponível'})
    const r=await fetch('https://api.mercadopago.com/v1/payments/'+encodeURIComponent(x.pagamento_id),{headers:{Authorization:'Bearer '+x.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if(!r.ok)return resp(503,{erro:'Consulta indisponível'})
    const p=await r.json()
    if(!compat(p,x.vendedor_id,x.valor_centavos,x.comissao_centavos)||String(p.id)!==x.pagamento_id)return resp(503,{erro:'Pagamento incompatível'})
    const estado=p.status==='approved'&&p.status_detail==='accredited'?'pago':p.status==='refunded'?'reembolsado':p.status==='cancelled'?'cancelado':null
    if(estado){const a=await db.rpc('mp_marketplace_atualizar_status',{p_id:id,p_payment:x.pagamento_id,p_status:estado});if(a.error||a.data!==true)return resp(503,{erro:'Conciliação indisponível'});x.status=estado}
   }
   return resp(200,exibir(x))
  }
  if(b.acao!=='criar'||!uuid.test(b.presente_id)||!Number.isSafeInteger(b.valor_centavos)||b.valor_centavos<500||b.valor_centavos>500000||typeof b.nome!=='string'||b.nome.trim().length<1||b.nome.trim().length>120||b.aceite_legal!==true||b.termos_versao!=='1.5'||b.privacidade_versao!=='1.5')return resp(400,{erro:'Dados inválidos'})
  const captcha=await validarTurnstilePix(b.turnstile_token,origem)
  if(captcha!=='ok')return resp(403,{erro:'Verificação obrigatória'})
  const anterior=await consulta()
  if(anterior.data)return resp(200,exibir(anterior.data))
  if(anterior.error)return resp(503,{erro:'Consulta indisponível'})
  const reserva=await db.rpc('mp_marketplace_reservar',{p_id:id,p_presente:b.presente_id,p_hash:hash,p_nome:b.nome,p_valor:b.valor_centavos}).maybeSingle()
  if(reserva.error||!reserva.data)return resp(409,{erro:'Pix indisponível para o formando ou valor não permitido'})
  const x=reserva.data
  if(!await obterPerfil(x.access_token,x.vendedor_id))return resp(503,{erro:'Conta fictícia não confirmada'})
  const h={Authorization:'Bearer '+x.access_token,Accept:'application/json'}
  const metodos=await fetch('https://api.mercadopago.com/v1/payment_methods',{headers:h,signal:AbortSignal.timeout(10000)})
  if(!metodos.ok||!(await metodos.json()).some((p:{id:string;status:string;payment_type_id:string})=>p.id==='pix'&&p.status==='active'&&p.payment_type_id==='bank_transfer'))return resp(503,{erro:'Pix indisponível para o vendedor'})
  const r=await fetch('https://api.mercadopago.com/v1/payments',{method:'POST',headers:{...h,'Content-Type':'application/json','X-Idempotency-Key':id},body:JSON.stringify({transaction_amount:b.valor_centavos/100,application_fee:x.comissao_centavos/100,payment_method_id:'pix',external_reference:id,description:'Contribuição fictícia Celevari',payer:{email,first_name:'Test',last_name:'User',identification:{type:'CPF',number:'19119119100'}}}),signal:AbortSignal.timeout(10000)})
  if(!r.ok)return resp(503,{erro:'Criação não confirmada'})
  const p=await r.json(),qr=p.point_of_interaction?.transaction_data?.qr_code,expira=p.date_of_expiration
  if(!compat(p,x.vendedor_id,b.valor_centavos,x.comissao_centavos)||p.status!=='pending'||typeof qr!=='string'||!qr||typeof expira!=='string'||!Number.isFinite(Date.parse(expira)))return resp(503,{erro:'Criação não confirmada'})
  const registro=await db.rpc('mp_marketplace_registrar',{p_id:id,p_payment:String(p.id),p_qr:qr,p_expira:expira})
  if(registro.error||registro.data!==true)return resp(503,{erro:'Criação não confirmada'})
  const final=await consulta()
  return final.error||!final.data?resp(503,{erro:'Consulta indisponível'}):resp(200,exibir(final.data))
 }catch{return resp(503,{erro:'Operação não confirmada. Consulte a mesma contribuição.'})}
})

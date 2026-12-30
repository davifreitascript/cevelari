import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
Deno.serve(async req=>{
 const nonce=req.headers.get('x-marketplace-worker')??''
 if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==projeto||! /^[a-f0-9]{64}$/.test(nonce))return Response.json({erro:'Não autorizado'},{status:401})
 try{
  const db=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  const a=await db.rpc('mp_marketplace_consumir_worker',{p_token:nonce})
  if(a.error||a.data!==true)return Response.json({erro:'Não autorizado'},{status:401})
  const r=await db.rpc('mp_marketplace_diagnostico_pix').maybeSingle()
  if(r.error||!r.data||typeof r.data.access_token!=='string'||!/^APP_USR-\S+$/.test(r.data.access_token))return Response.json({erro:'Conta não disponível'},{status:409})
  const headers={Authorization:'Bearer '+r.data.access_token,Accept:'application/json'}
  const perfil=await fetch('https://api.mercadolibre.com/users/me',{method:'GET',headers,signal:AbortSignal.timeout(5000)})
  if(!perfil.ok)return Response.json({etapa:'perfil',http:perfil.status},{status:502})
  const u=await perfil.json()
  if(String(u.id)!==r.data.vendedor_id||u.site_id!=='MLB'||!Array.isArray(u.tags)||u.tags.includes('test_user'))return Response.json({erro:'Conta incompatível'},{status:409})
  const resp=await fetch('https://api.mercadopago.com/v1/payment_methods',{method:'GET',headers,signal:AbortSignal.timeout(5000)})
  if(!resp.ok)return Response.json({etapa:'metodos',http:resp.status},{status:502})
  const lista=await resp.json()
  if(!Array.isArray(lista))return Response.json({erro:'Formato incompatível'},{status:502})
  const pix=lista.filter(p=>p?.id==='pix').map(p=>({status:typeof p.status==='string'&&['active','inactive','deactivated','temporarily_inactive'].includes(p.status)?p.status:p.status==null?'ausente':'outro',tipo:p.payment_type_id==='bank_transfer'?'bank_transfer':p.payment_type_id==null?'ausente':'outro'}))
  return Response.json({conta_real_confirmada:true,total_metodos:lista.length,pix},{headers:{'Cache-Control':'no-store'}})
 }catch{return Response.json({erro:'Diagnóstico indisponível'},{status:503})}
})

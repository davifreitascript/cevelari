import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
Deno.serve(async (req:Request)=>{
 const projeto=Deno.env.get('SUPABASE_URL')??'', key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',email=(Deno.env.get('MP_SPLIT_TESTE_COMPRADOR_EMAIL')??'').toLowerCase(),nonce=req.headers.get('x-diagnostico-teste')??''
 if(projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co'||!key||req.method!=='POST'||!/^[0-9a-f]{64}$/.test(nonce)||!/^[a-z0-9._%+-]{1,64}@testuser\.com$/.test(email)) return Response.json({resultado:'indisponivel'},{status:403})
 try{
 const b=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const a=await b.rpc('mp_split_teste_consumir_diagnostico',{p_token:nonce})
 if(a.error||a.data!==true)return Response.json({resultado:'nao_autorizado'},{status:401})
 const reserva=await b.rpc('mp_split_teste_reservar_pagamento_ficticio',{p_email:email})
 if(reserva.error||!Array.isArray(reserva.data)||reserva.data.length!==1)throw new Error()
 const item=reserva.data[0]
 if(typeof item.access_token!=='string'||!/^APP_USR-\S+$/.test(item.access_token)||typeof item.vendedor_id!=='string')throw new Error()
 const headers={Authorization:'Bearer '+item.access_token,Accept:'application/json'}
 const perfil=await fetch('https://api.mercadolibre.com/users/me',{headers,signal:AbortSignal.timeout(10000)})
 const u=await perfil.json()
 if(!perfil.ok||String(u.id)!==item.vendedor_id||u.site_id!=='MLB'||!Array.isArray(u.tags)||!u.tags.includes('test_user'))return Response.json({resultado:'conta_invalida'},{status:403})
 const metodos=await fetch('https://api.mercadopago.com/v1/payment_methods',{headers,signal:AbortSignal.timeout(10000)})
 let pix={http:metodos.status,encontrado:false,ativo:false,tipo_esperado:false}
 if(metodos.ok){
   const dados:unknown=await metodos.json()
   if(Array.isArray(dados)){
     const p=dados.find(x=>x && typeof x==='object' && x.id==='pix')
     pix={http:metodos.status,encontrado:Boolean(p),ativo:p?.status==='active',tipo_esperado:p?.payment_type_id==='bank_transfer'}
   }
 }
 const r=await fetch('https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&external_reference=celevari-teste-conta-ficticia-1',{headers,signal:AbortSignal.timeout(10000)})
 if(!r.ok)return Response.json({resultado:'consulta_indisponivel',http_provedor:r.status,pix},{status:502})
 const d=await r.json()
 if(!Array.isArray(d.results)||!d.paging||!Number.isInteger(d.paging.total))throw new Error()
 const validos=d.results.filter((p:Record<string,unknown>)=>p.external_reference==='celevari-teste-conta-ficticia-1'&&String(p.collector_id)===item.vendedor_id&&p.live_mode===false)
 return Response.json({resultado:'consulta_concluida',total:d.paging.total,correspondentes:validos.length,status:validos.map((p:Record<string,unknown>)=>p.status),pix},{headers:{'Cache-Control':'no-store'}})
 }catch{return Response.json({resultado:'consulta_indisponivel'},{status:503})}
})
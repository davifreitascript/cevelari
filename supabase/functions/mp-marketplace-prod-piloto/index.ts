import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
import {validarPagador,validarCriacaoPiloto} from '../_shared/mercadopago-piloto-producao.ts'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
Deno.serve(async req=>{
 const origem=req.headers.get('origin')??''
 if(!['https://celevari.com.br','https://www.celevari.com.br'].includes(origem))return Response.json({erro:'Origem inválida'},{status:403})
 const headers={'Access-Control-Allow-Origin':origem,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
 const resp=(s:number,b:unknown)=>Response.json(b,{status:s,headers})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==projeto)return resp(503,{erro:'Indisponível'})
 const authorization=req.headers.get('authorization')??''
 if(!authorization.startsWith('Bearer '))return resp(401,{erro:'Sessão necessária'})
 try{
  const db=createClient(projeto,Deno.env.get('SUPABASE_ANON_KEY')??'',{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}})
  const u=await db.auth.getUser(),admin=await db.rpc('is_admin_mfa')
  if(u.error||!u.data.user||admin.error||admin.data!==true)return resp(403,{erro:'Acesso negado'})
  const b=await req.json(),s=await db.rpc('mp_marketplace_piloto_status')
  if(s.error)return resp(503,{erro:'Consulta indisponível'})
  if(b?.acao==='status')return resp(200,s.data)
  if(b?.acao!=='criar'||s.data?.habilitado!==true||s.data?.tentativa||s.data?.alvo?.formando_id!==b.formando_id||s.data.percentual_comissao!==5||b.percentual_comissao!==5)return resp(409,{erro:'Piloto não disponível. Consulte a tentativa existente.'})
  const pagador=validarPagador(b)
  if(!pagador)return resp(400,{erro:'Dados ou aceite inválidos'})
  const service=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  const res=await service.rpc('mp_marketplace_reservar_piloto',{p_admin:u.data.user.id,p_formando:b.formando_id,p_taxa:b.percentual_comissao,p_nome:pagador.nome+' '+pagador.sobrenome,p_aceite:true}).maybeSingle()
  if(res.error||!res.data)return resp(409,{erro:'Reserva não confirmada. Consulte o status.'})
  const x=res.data
  if(x.comissao_centavos!==25||typeof x.access_token!=='string'||!/^APP_USR-\S+$/.test(x.access_token))return resp(503,{erro:'Criação não confirmada; não repetir.'})
  const h={Authorization:'Bearer '+x.access_token,Accept:'application/json'}
  const perfil=await fetch('https://api.mercadolibre.com/users/me',{headers:h,signal:AbortSignal.timeout(5000)})
  if(!perfil.ok)return resp(503,{erro:'Conta não confirmada; consulte o status.'})
  const u2=await perfil.json()
  if(String(u2.id)!==x.vendedor_id||u2.site_id!=='MLB'||!Array.isArray(u2.tags)||u2.tags.includes('test_user'))return resp(503,{erro:'Conta incompatível; consulte o status.'})
  const m=await fetch('https://api.mercadopago.com/v1/payment_methods',{headers:h,signal:AbortSignal.timeout(5000)})
  if(!m.ok)return resp(503,{erro:'Pix não confirmado; consulte o status.'})
  const metodos=await m.json()
  if(!Array.isArray(metodos)||!metodos.some(p=>p?.id==='pix'&&p.status==='active'&&p.payment_type_id==='bank_transfer'))return resp(503,{erro:'Pix indisponível; consulte o status.'})
  // Uma única reserva persistente. Nunca repetir POST em resposta incerta.
  const r=await fetch('https://api.mercadopago.com/v1/payments',{method:'POST',headers:{...h,'Content-Type':'application/json','X-Idempotency-Key':x.id},body:JSON.stringify({transaction_amount:5,application_fee:x.comissao_centavos/100,payment_method_id:'pix',external_reference:x.id,description:'Validação técnica Celevari',date_of_expiration:new Date(Date.now()+30*60000).toISOString(),payer:{email:pagador.email,first_name:pagador.nome,last_name:pagador.sobrenome,identification:{type:'CPF',number:pagador.cpf}}}),signal:AbortSignal.timeout(10000)})
  if(!r.ok)return resp(503,{erro:'Criação não confirmada; consulte a mesma tentativa.'})
  const p=validarCriacaoPiloto(await r.json(),x.id,x.vendedor_id,x.comissao_centavos)
  if(!p)return resp(503,{erro:'Dados do pagamento não confirmados; aguarde a conciliação.'})
  const reg=await service.rpc('mp_marketplace_registrar_piloto',{p_id:x.id,p_payment:p.pagamento_id,p_qr:p.qr,p_expira:p.expira})
  if(reg.error||reg.data!==true)return resp(503,{erro:'Registro não confirmado; aguarde a conciliação.'})
  return resp(200,{sucesso:true})
 }catch{return resp(503,{erro:'Operação não confirmada. Consulte o status antes de qualquer ação.'})}
})

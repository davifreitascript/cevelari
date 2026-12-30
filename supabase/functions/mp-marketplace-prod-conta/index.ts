import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
Deno.serve(async req=>{
 const origem=req.headers.get('origin')??''
 if(origem!=='https://celevari.com.br'&&origem!=='https://www.celevari.com.br')return Response.json({erro:'Origem inválida'},{status:403})
 const headers={'Access-Control-Allow-Origin':origem,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
 const resp=(status:number,body:unknown)=>Response.json(body,{status,headers})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==projeto)return resp(503,{erro:'Indisponível'})
 const auth=req.headers.get('authorization')??''
 if(!auth.startsWith('Bearer '))return resp(401,{erro:'Sessão necessária'})
 try{
  const db=createClient(projeto,Deno.env.get('SUPABASE_ANON_KEY')??'',{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}})
  const u=await db.auth.getUser()
  if(u.error||!u.data.user)return resp(401,{erro:'Sessão inválida'})
  const b=await req.json()
  if(b?.acao!=='status')return resp(503,{erro:'Conexão em preparação'})
  const r=await db.rpc('mp_marketplace_status')
  if(r.error)return resp(403,{erro:'Acesso indisponível'})
  return resp(200,{...r.data,ambiente:'producao',onboarding_disponivel:false,checkout_disponivel:false})
 }catch{return resp(503,{erro:'Indisponível'})}
})

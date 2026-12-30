// Barreira adicional de produção: nenhuma criação de pagamentos neste release.
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
Deno.serve(async req=>{
 const origem=req.headers.get('origin')??''
 if(origem!=='https://celevari.com.br'&&origem!=='https://www.celevari.com.br')return Response.json({erro:'Origem inválida'},{status:403})
 const headers={'Access-Control-Allow-Origin':origem,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
 const resp=(status:number,body:unknown)=>Response.json(body,{status,headers})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==projeto)return resp(503,{erro:'Checkout indisponível'})
 try{
  const b=await req.json()
  if(b?.acao==='disponibilidade')return resp(200,{disponivel:false,ambiente:'producao'})
 }catch{/* solicitação inválida */}
 return resp(503,{erro:'Checkout em preparação',sem_registro:true})
})

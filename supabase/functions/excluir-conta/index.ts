import { createClient } from "npm:@supabase/supabase-js@2";
const origins=new Set(["https://celevari.com.br","https://celevari.vercel.app"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc=new TextEncoder();
async function hash(secret:string,usuario:string,sessao:string,email:string,pedido:string,codigo:string){
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const bytes=await crypto.subtle.sign("HMAC",key,enc.encode(JSON.stringify(["celevari-excluir-conta-v1",usuario,sessao,email,pedido,codigo])));
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
}
function gerarCodigo(){
 const numeros=new Uint32Array(1);
 // Rejection sampling evita viés de módulo.
 do{crypto.getRandomValues(numeros)}while(numeros[0]>=4294000000);
 return String(numeros[0]%1000000).padStart(6,"0");
}
Deno.serve(async req=>{
 const origin=req.headers.get("origin")??"";
 const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return reply({erro:"origem"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({erro:"metodo"},405);
 try{
  const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if(!token)return reply({erro:"sessao"},401);
  const url=Deno.env.get("SUPABASE_URL")!, service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anon=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await anon.auth.getUser(token);
  if(error||!user||!user.email||!user.email_confirmed_at||user.is_anonymous)return reply({erro:"sessao"},401);
  // getUser validou o token assinado; o banco revalida session_id, identidade, e MFA.
  const parte=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");
  const claims=JSON.parse(atob(parte.padEnd(Math.ceil(parte.length/4)*4,"=")));
  if(claims.sub!==user.id||!uuid.test(claims.session_id??""))return reply({erro:"sessao"},401);
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return reply({erro:"formato"},415);
  const reader=req.body?.getReader();if(!reader)return reply({erro:"formato"},400);
  const partes:Uint8Array[]=[];let tamanho=0;
  while(true){const {done,value}=await reader.read();if(done)break;tamanho+=value.length;if(tamanho>2048){await reader.cancel();return reply({erro:"formato"},413)}partes.push(value)}
  const bytes=new Uint8Array(tamanho);let offset=0;for(const p of partes){bytes.set(p,offset);offset+=p.length}
  let body;try{body=JSON.parse(new TextDecoder().decode(bytes))}catch{return reply({erro:"formato"},400)}
  const email=user.email.trim().toLowerCase();
  if(typeof body?.email!=="string"||body.email.trim().toLowerCase()!==email)return reply({erro:"email"},400);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const params={p_usuario:user.id,p_sessao:claims.session_id,p_email:email,p_aal:claims.aal??""};
  const erroBanco=(estado:string|null)=>reply({erro:estado??"indisponivel"},estado==="limite"?429:estado==="codigo"?400:403);
  if(body.acao==="enviar"){
   const apiKey=Deno.env.get("RESEND_API_KEY");
   if(!apiKey||!service)return reply({erro:"indisponivel"},503);
   const pedido=crypto.randomUUID(),codigo=gerarCodigo();
   const digest=await hash(service,user.id,claims.session_id,email,pedido,codigo);
   const {data:estado,error:falha}=await admin.rpc("exclusao_conta_solicitar",{...params,p_pedido:pedido,p_hash:digest});
   if(falha)return reply({erro:"indisponivel"},503);
   if(estado!=="ok")return erroBanco(estado);
   const resposta=await fetch("https://api.resend.com/emails",{
    method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":"exclusao-conta-"+pedido},
    signal:AbortSignal.timeout(15000),
    body:JSON.stringify({from:"Celevari <notificacoes@celevari.com.br>",to:[user.email],subject:"Celevari | Confirmação de exclusão de conta",
      text:"Seu código para excluir sua conta Celevari é: "+codigo+"\n\nVálido por 10 minutos. A exclusão é irreversível. Se você não solicitou, ignore este e-mail. Nunca compartilhe o código."})
   });
   if(!resposta.ok)return reply({erro:"envio"},503);
   return reply({ok:true,pedido});
  }
  if(body.acao==="confirmar"){
   if(typeof body.pedido!=="string"||!uuid.test(body.pedido)||typeof body.codigo!=="string"||!/^\d{6}$/.test(body.codigo))return reply({erro:"codigo"},400);
   const digest=await hash(service,user.id,claims.session_id,email,body.pedido,body.codigo);
   const {data:estado,error:falha}=await admin.rpc("exclusao_conta_confirmar",{...params,p_pedido:body.pedido,p_hash:digest});
   if(falha)return reply({erro:"indisponivel"},503);
   if(estado!=="ok")return erroBanco(estado);
   // Nunca aceita ID de usuário no corpo, nunca exclui antes da confirmação.
   // Soft-delete Auth é irreversível e preserva as FKs de auditoria; o trigger arquiva o perfil.
   const {error:exclusao}=await admin.auth.admin.deleteUser(user.id,true);
   if(exclusao)return reply({erro:"indisponivel"},503);
   const {data:concluida,error:verificacao}=await admin.rpc("exclusao_conta_concluida",{p_usuario:user.id});
   if(verificacao||concluida!==true)return reply({erro:"indisponivel"},503);
   return reply({ok:true});
  }
  return reply({erro:"formato"},400);
 }catch{return reply({erro:"indisponivel"},503)}
});

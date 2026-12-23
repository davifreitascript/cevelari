import {createClient} from "npm:@supabase/supabase-js@2";
const origins=new Set(["https://celevari.com.br","https://celevari.vercel.app"]);
const hex=/^[a-f0-9]{64}$/;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
async function hash(b:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");}
Deno.serve(async req=>{
const origin=req.headers.get("origin")||"";
const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"","Access-Control-Allow-Headers":"authorization,apikey,x-client-info,content-type,x-contribuicao-id,x-recuperacao-token","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const reply=(status:number,body:unknown)=>Response.json(body,{status,headers});
if(!origins.has(origin))return reply(403,{erro:"Origem inválida"});
if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
if(req.method!=="POST")return reply(405,{erro:"Método inválido"});
const id=req.headers.get("x-contribuicao-id")||"",token=req.headers.get("x-recuperacao-token")||"";
if(!uuid.test(id)||!hex.test(token))return reply(400,{erro:"Solicitação inválida"});
const mime=req.headers.get("content-type")||"";
const ext=mime==="application/pdf"?"pdf":mime==="image/jpeg"?"jpg":mime==="image/png"?"png":null;
if(!ext)return reply(415,{erro:"Formato inválido"});
// Early rejection is complementary to the streaming limit; never trust Content-Length alone.
const declaredLength=req.headers.get("content-length");
if(declaredLength!==null){
  if(!/^[0-9]+$/.test(declaredLength))return reply(400,{erro:"Tamanho inválido"});
  const length=Number(declaredLength);
  if(!Number.isSafeInteger(length)||length>5242880)return reply(413,{erro:"Limite de 5 MB"});
  if(length===0)return reply(400,{erro:"Arquivo ausente"});
}
try{
const admin=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const h=await hash(new TextEncoder().encode(token));
const {data,error}=await admin.rpc("pix_direto_consultar_interno",{p_id:id,p_token_hash:h});
if(error||!data||data.contribuicao_id!==id||data.status!=="aguardando_pagamento")return reply(404,{erro:"Contribuição indisponível"});
const reader=req.body?.getReader();if(!reader)return reply(400,{erro:"Arquivo ausente"});
let size=0;const parts:Uint8Array[]=[];
while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5242880){await reader.cancel();return reply(413,{erro:"Limite de 5 MB"});}parts.push(value);}
const b=new Uint8Array(size);let offset=0;for(const p of parts){b.set(p,offset);offset+=p.length;}
const match=(o:number,s:number[])=>s.every((v,i)=>b[o+i]===v);
const valid=ext==="pdf"?size>=20&&match(0,[37,80,68,70,45])&&new TextDecoder().decode(b.slice(-1024)).trimEnd().endsWith("%%EOF"):ext==="jpg"?size>=12&&match(0,[255,216,255])&&match(size-2,[255,217]):size>=45&&match(0,[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])&&match(size-12,[0,0,0,0,73,69,78,68,174,66,96,130]);
if(!valid)return reply(400,{erro:"Conteúdo inválido"});
const sha=await hash(b),path=id+"/"+crypto.randomUUID()+"."+ext;
const bucket=admin.storage.from("pix-comprovantes");
const {error:up}=await bucket.upload(path,b,{contentType:mime,upsert:false,cacheControl:"0"});
if(up)return reply(503,{erro:"Falha no armazenamento"});
const {data:registro,error:err}=await admin.rpc("registrar_comprovante_pix",{p_id:id,p_hash_token:h,p_arquivo:path,p_sha256:sha,p_mime:mime,p_tamanho:size});
if(err){if(err.code==="23505"||err.code==="P0001"||err.code==="23514"){await bucket.remove([path]);return reply(409,{erro:"Comprovante duplicado ou contribuição indisponível"});}return reply(503,{erro:"Não foi possível confirmar o registro"});}
return reply(201,{sucesso:true,comprovante_id:registro,status:"pendente"});
}catch{return reply(503,{erro:"Serviço temporariamente indisponível"});}
});
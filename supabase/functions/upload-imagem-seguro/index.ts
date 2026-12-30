import { createClient } from "npm:@supabase/supabase-js@2";
const origins=new Set(["https://celevari.com.br","https://celevari.vercel.app"]);
Deno.serve(async req=>{
 const origin=req.headers.get("origin")??"";
 const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
 if(!origins.has(origin))return reply({erro:"Origem inválida"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({erro:"Método inválido"},405);
 try {
 const authorization=req.headers.get("authorization");
 if(!authorization?.startsWith("Bearer "))return reply({erro:"Não autorizado"},401);
 const url=Deno.env.get("SUPABASE_URL")!;
 const client=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(authorization.slice(7));
 if(error||!user)return reply({erro:"Não autorizado"},401);
 const bucket=new URL(req.url).searchParams.get("bucket");
 if(!bucket||!["formandos","presentes","album-turma","perfis-formandos","perfis-administradores"].includes(bucket))return reply({erro:"Destino inválido"},400);
 let prefix="";
 if(bucket==="presentes"||bucket==="perfis-formandos"){
 const {data:id,error:e}=await client.rpc("meu_formando_id");
 const {data:ok,error:m}=await client.rpc("is_formando_mfa");
 if(e||m||!id||ok!==true)return reply({erro:"Acesso negado"},403);
 prefix=id+"/";
 }else if(bucket==="perfis-administradores"){
 const {data:id,error:e}=await client.rpc("meu_perfil_admin_id");
 const {data:ok,error:m}=await client.rpc("is_admin_mfa");
 if(e||m||!id||ok!==true)return reply({erro:"Acesso negado"},403);
 prefix=id+"/";
 }else{
 const {data:ok,error:e}=await client.rpc("is_admin_mfa");
 if(e||ok!==true)return reply({erro:"Acesso negado"},403);
 }
 const mime=req.headers.get("content-type")??"";
 const ext:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
 if(!ext[mime]||(bucket==="album-turma"&&mime!=="image/jpeg"))return reply({erro:"Formato inválido"},415);
 const reader=req.body?.getReader();if(!reader)return reply({erro:"Arquivo ausente"},400);
 const parts:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5242880){await reader.cancel();return reply({erro:"Arquivo excede 5 MB"},413);}parts.push(value);}
 const b=new Uint8Array(size);let pos=0;for(const part of parts){b.set(part,pos);pos+=part.length;}
 const match=(offset:number,sig:number[])=>sig.every((v,i)=>b[offset+i]===v);
 const valid=mime==="image/jpeg"?size>=12&&match(0,[255,216,255])&&match(size-2,[255,217]):mime==="image/png"?size>=45&&match(0,[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])&&match(size-12,[0,0,0,0,73,69,78,68,174,66,96,130]):size>=20&&match(0,[82,73,70,70])&&match(8,[87,69,66,80])&&new DataView(b.buffer).getUint32(4,true)===size-8&&(match(12,[86,80,56,32])||match(12,[86,80,56,76])||match(12,[86,80,56,88]));
 if(!valid)return reply({erro:"Conteúdo de imagem inválido"},400);
 const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 const path=prefix+crypto.randomUUID()+"."+ext[mime];
 const {error:uploadError}=await admin.storage.from(bucket).upload(path,b,{contentType:mime,cacheControl:bucket==="album-turma"?"0":"3600",upsert:false});
 if(uploadError)return reply({erro:"Falha no envio"},500);
 return reply({path,publicUrl:bucket==="album-turma"?null:admin.storage.from(bucket).getPublicUrl(path).data.publicUrl},201);
 }catch{return reply({erro:"Falha no processamento"},500);}
});

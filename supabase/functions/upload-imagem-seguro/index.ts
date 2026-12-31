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
 const params=new URL(req.url).searchParams;
 const bucket=params.get("bucket");
 const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
 if(params.get("acao")==="decidir-moderacao"){
  const {data:ok,error:e}=await client.rpc("equipe_mfa");
  if(e||ok!==true)return reply({erro:"Acesso negado"},403);
  if(req.headers.get("content-type")!=="application/json")return reply({erro:"Formato inválido"},415);
  const reader=req.body?.getReader();if(!reader)return reply({erro:"Pedido inválido"},400);
  let tamanho=0;const partes:Uint8Array[]=[];
  while(true){const {done,value}=await reader.read();if(done)break;tamanho+=value.length;if(tamanho>1024){await reader.cancel();return reply({erro:"Pedido excede limite"},413);}partes.push(value);}
  const bytes=new Uint8Array(tamanho);let offset=0;for(const parte of partes){bytes.set(parte,offset);offset+=parte.length;}
  let body;try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({erro:"Pedido inválido"},400);}
  if(!body||typeof body.id!=="string"||!(/^[0-9a-f-]{36}$/i.test(body.id))||typeof body.aprovar!=="boolean")return reply({erro:"Pedido inválido"},400);
  const {data:permitido,error:semPermissao}=await client.rpc("moderacao_revisor_midia",{p_id:body.id});
  if(semPermissao||permitido!==true)return reply({erro:"Acesso negado"},403);
  const {data:registro,error:consulta}=await admin.rpc("moderacao_dados_midia",{p_id:body.id}).maybeSingle();
  if(consulta||!registro||registro.estado!=="pendente")return reply({erro:"Revisão indisponível"},409);
  const dest=registro.bucket, caminho=registro.caminho;
  if(!["perfis-formandos","perfis-administradores"].includes(dest))return reply({erro:"Destino inválido"},400);
  if(body.aprovar){
   const {data:blob,error:leitura}=await admin.storage.from("moderacao-perfis").download(dest+"/"+caminho);
   if(leitura||!blob)return reply({erro:"Imagem indisponível"},409);
   const tipos:Record<string,string>={jpg:"image/jpeg",png:"image/png",webp:"image/webp"};
   const tipo=tipos[caminho.split(".").pop()??""];
   if(!tipo)return reply({erro:"Formato inválido"},400);
   const {error:copia}=await admin.storage.from(dest).upload(caminho,blob,{contentType:tipo,cacheControl:"3600",upsert:false});
   if(copia){
    // Retry após cópia bem-sucedida e falha na decisão: apenas o mesmo conteúdo pode ser reutilizado.
    const {data:existente,error:err}=await admin.storage.from(dest).download(caminho);
    if(err||!existente)return reply({erro:"Falha ao promover imagem"},500);
    const digest=async(b:Blob)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer()))).join(",");
    if(await digest(existente)!==await digest(blob))return reply({erro:"Conflito de imagem"},409);
   }
  }
  const {data:decidida,error:decisao}=await admin.rpc("moderacao_decidir_midia",{p_id:body.id,p_aprovar:body.aprovar,p_revisor:user.id});
  if(decisao||decidida!==true)return reply({erro:"Decisão não confirmada"},409);
  return reply({ok:true});
 }
 if(!bucket||!["formandos","presentes","album-turma","perfis-formandos","perfis-administradores"].includes(bucket))return reply({erro:"Destino inválido"},400);
 let prefix="";
 if(bucket==="presentes"||bucket==="perfis-formandos"){
 const {data:id,error:e}=await client.rpc("meu_formando_id");
 const {data:ok,error:m}=await client.rpc("is_formando_mfa");
 if(e||m||!id||ok!==true)return reply({erro:"Acesso negado"},403);
 prefix=id+"/";
 }else if(bucket==="perfis-administradores"){
 const {data:id,error:e}=await client.rpc("meu_perfil_admin_id");
 const {data:ok,error:m}=await client.rpc("equipe_mfa");
 if(e||m||!id||ok!==true)return reply({erro:"Acesso negado"},403);
 prefix=id+"/";
 }else{
 const {data:ok,error:e}=await client.rpc("is_admin_mfa");
 if(e||ok!==true)return reply({erro:"Acesso negado"},403);
 }
 const direto=params.get("acao")==="salvar-midia-admin";
 if(direto){
  // A ação explícita é exclusiva do administrador real, com perfil próprio e MFA.
  // O bucket compartilhado pela equipe não é prova de cargo administrativo.
  if(bucket!=="perfis-administradores")return reply({erro:"Destino inválido"},403);
  const {data:ok,error:e}=await client.rpc("is_admin_mfa");
  if(e||ok!==true)return reply({erro:"Acesso negado"},403);
 }
 const importar=params.get("acao")==="importar-avatar-inicial";
 let arquivo:Request|Response=req;
 if(importar){
  if(!["perfis-formandos","perfis-administradores"].includes(bucket)||params.get("destino")!=="avatar")return reply({erro:"Destino inválido"},400);
  // A reserva consome apenas a foto capturada no INSERT original de auth.users.
  const {data:inicial,error:reserva}=await admin.rpc("avatar_google_reservar",{p_usuario:user.id,p_perfil:prefix.slice(0,-1),p_bucket:bucket});
  if(reserva)return reply({erro:"Importação indisponível"},409);
  if(typeof inicial!=="string"||!inicial)return reply({importado:false});
  let externo:URL;try{externo=new URL(inicial);}catch{return reply({importado:false});}
  if(externo.protocol!=="https:"||!/^lh[0-9]+\.googleusercontent\.com$/.test(externo.hostname)||externo.port||externo.username||externo.password)return reply({importado:false});
  // Sem redirects, credenciais, cookies ou host escolhido pelo cliente.
  arquivo=await fetch(externo,{redirect:"error",signal:AbortSignal.timeout(8000),headers:{Accept:"image/jpeg,image/png,image/webp"}});
  if(!arquivo.ok)return reply({importado:false});
 }
 const mime=importar?(arquivo.headers.get("content-type")??"").split(";")[0].trim():req.headers.get("content-type")??"";
 const ext:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
 if(!ext[mime]||(bucket==="album-turma"&&mime!=="image/jpeg"))return reply({erro:"Formato inválido"},415);
 const reader=arquivo.body?.getReader();if(!reader)return reply({erro:"Arquivo ausente"},400);
 const parts:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5242880){await reader.cancel();return reply({erro:"Arquivo excede 5 MB"},413);}parts.push(value);}
 const b=new Uint8Array(size);let pos=0;for(const part of parts){b.set(part,pos);pos+=part.length;}
 const match=(offset:number,sig:number[])=>sig.every((v,i)=>b[offset+i]===v);
 const valid=mime==="image/jpeg"?size>=12&&match(0,[255,216,255])&&match(size-2,[255,217]):mime==="image/png"?size>=45&&match(0,[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])&&match(size-12,[0,0,0,0,73,69,78,68,174,66,96,130]):size>=20&&match(0,[82,73,70,70])&&match(8,[87,69,66,80])&&new DataView(b.buffer).getUint32(4,true)===size-8&&(match(12,[86,80,56,32])||match(12,[86,80,56,76])||match(12,[86,80,56,88]));
 if(!valid)return reply({erro:"Conteúdo de imagem inválido"},400);
 const path=prefix+crypto.randomUUID()+"."+ext[mime];
 if(bucket==="perfis-formandos"||bucket==="perfis-administradores"){
  const destino=params.get("destino");
  if(destino!=="avatar"&&destino!=="capa")return reply({erro:"Destino de perfil inválido"},400);
  const quarentena=bucket+"/"+path;
  const {error:pendente}=await admin.storage.from("moderacao-perfis").upload(quarentena,b,{contentType:mime,cacheControl:"0",upsert:false});
  if(pendente)return reply({erro:"Falha no envio"},500);
  const dados={p_usuario:user.id,p_perfil:prefix.slice(0,-1),p_bucket:bucket,p_caminho:path};
  const {data:registro,error:falha}=importar?await admin.rpc("avatar_google_registrar",dados):await admin.rpc("moderacao_registrar_midia",{...dados,p_destino:destino});
  if(falha||!registro){await admin.storage.from("moderacao-perfis").remove([quarentena]);return reply({erro:"Não foi possível colocar a imagem em análise"},409);}
  if(direto){
   // Preserva a trilha de auditoria e a regra do banco: só vincular mídia aprovada.
   // A autorização é automática pelo próprio administrador autenticado, sem fila manual.
   const {data:permitido,error:semPermissao}=await client.rpc("moderacao_revisor_midia",{p_id:registro});
   const {data:aindaAdmin,error:semAdmin}=await client.rpc("is_admin_mfa");
   if(semPermissao||permitido!==true||semAdmin||aindaAdmin!==true)return reply({erro:"Acesso negado"},403);
   const {error:copia}=await admin.storage.from(bucket).upload(path,b,{contentType:mime,cacheControl:"3600",upsert:false});
   if(copia)return reply({erro:"Falha ao salvar imagem"},500);
   const {data:decidida,error:decisao}=await admin.rpc("moderacao_decidir_midia",{p_id:registro,p_aprovar:true,p_revisor:user.id});
   if(decisao||decidida!==true)return reply({erro:"Imagem não confirmada"},409);
   return reply({id:registro,path,publicUrl:null,pendente:false},201);
  }
  return reply({id:registro,path,publicUrl:null,pendente:true},202);
 }
 const {error:uploadError}=await admin.storage.from(bucket).upload(path,b,{contentType:mime,cacheControl:bucket==="album-turma"?"0":"3600",upsert:false});
 if(uploadError)return reply({erro:"Falha no envio"},500);
 return reply({path,publicUrl:bucket==="album-turma"?null:admin.storage.from(bucket).getPublicUrl(path).data.publicUrl},201);
 }catch{return reply({erro:"Falha no processamento"},500);}
});

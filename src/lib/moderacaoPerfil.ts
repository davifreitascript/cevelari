import { supabase } from './supabase'
export type MidiaModeracao={id:string;caminho:string;destino:'avatar'|'capa';estado:'pendente'|'aprovada'|'rejeitada';criado_em:string}
export type BucketModeracao='perfis-formandos'|'perfis-administradores'
async function chamada(query:string,body:Blob|string,contentType:string){
 const {data,error}=await supabase.auth.getSession()
 if(error||!data.session)throw new Error('Sessão inválida.')
 const res=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/upload-imagem-seguro?'+query,{
 method:'POST',headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:'Bearer '+data.session.access_token,'Content-Type':contentType},body})
 const resultado=await res.json().catch(()=>null)
 if(!res.ok)throw new Error('MODERACAO_ENVIO_FALHOU')
 return resultado
}
export async function enviarMidiaModeracao(bucket:BucketModeracao,destino:'avatar'|'capa',arquivo:Blob){
 const r=await chamada(new URLSearchParams({bucket,destino}).toString(),arquivo,arquivo.type)
 if(r?.pendente!==true||typeof r.id!=='string')throw new Error('MODERACAO_ENVIO_FALHOU')
 return r.id as string
}
export async function decidirMidiaModeracao(id:string,aprovar:boolean){
 const r=await chamada('acao=decidir-moderacao',JSON.stringify({id,aprovar}),'application/json')
 if(r?.ok!==true)throw new Error('Decisão não confirmada')
}

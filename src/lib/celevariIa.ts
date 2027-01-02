import { supabase } from './supabase'

export type CategoriaIA='visitante'|'formando'|'admin'|'moderador'
export type StatusIA={ativo:boolean;tem_historico:boolean;restantes:number;categoria:CategoriaIA}
export type ConversaIA={id:string;titulo:string;atualizado_em:string}
export type TurnoIA={id:string;pergunta:string;resposta:string|null;estado:'pendente'|'concluido'|'erro';criado_em:string}
export type EventoIA={tipo:'inicio';id:string;conversa:string;restantes:number}|{tipo:'delta';texto:string}|{tipo:'fim'}|{tipo:'erro';mensagem:string}
export const versaoCienciaIA='1'
export const maxPerguntaIA=1200

export async function perguntarIA(pergunta:string,conversa:string|null,id:string,signal:AbortSignal,onEvento:(e:EventoIA)=>void){
  const {data,error}=await supabase.auth.getSession()
  if(error||!data.session)throw new Error('Sua sessão expirou. Entre novamente.')
  const response=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/celevari-ai',{
    method:'POST',signal,headers:{Authorization:'Bearer '+data.session.access_token,apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({id,conversa,pergunta,consentimento:versaoCienciaIA})
  })
  if(!response.ok||!response.body){
    const body=await response.json().catch(()=>null)
    throw new Error(typeof body?.mensagem==='string'?body.mensagem:'Assistente temporariamente indisponível.')
  }
  const reader=response.body.getReader()
  const decoder=new TextDecoder()
  let buffer='',final=false
  try{
    while(true){
      const {done,value}=await reader.read()
      buffer+=done?decoder.decode():decoder.decode(value,{stream:true})
      if(buffer.length>100000)throw new Error('Resposta inválida.')
      const linhas=buffer.split('\n');buffer=linhas.pop()??''
      if(done&&buffer.trim())linhas.push(buffer)
      for(const linha of linhas){
        if(!linha.trim())continue
        const e=JSON.parse(linha) as EventoIA
        if(e.tipo==='inicio'||e.tipo==='delta'||e.tipo==='fim'||e.tipo==='erro')onEvento(e)
        if(e.tipo==='fim'||e.tipo==='erro')final=true
      }
      if(done)break
    }
    if(!final)throw new Error('A conexão foi interrompida. Consulte o histórico antes de tentar novamente.')
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}

import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

export type NivelSelo = 'bronze' | 'prata' | 'ouro' | 'equipe' | 'moderador'
type Selos = Record<string,NivelSelo>
const niveis = new Set<string>(['bronze','prata','ouro','equipe','moderador'])
const vazio:Selos = {}
export function nivelSelo(valor:unknown):valor is NivelSelo {
  return typeof valor==='string' && niveis.has(valor)
}

// A resposta é associada à conta e aos perfis solicitados. Nenhum selo é
// inferido de metadados, da sessão AAL1/2 ou do tipo de página.
export function useSelosVerificados(ids:readonly string[],proprio=false):Selos {
  const {session,mfaConfigurado}=useAuth()
  const uid=session?.user.id ?? ''
  const lista=[...new Set(ids.filter(Boolean))].sort().join(',')
  const chave=JSON.stringify([uid,lista,proprio,mfaConfigurado])
  const [estado,setEstado]=useState<{chave:string;selos:Selos}|null>(null)
  useEffect(()=>{
    if(!uid||(!lista&&!proprio))return
    let ativo=true,geracao=0
    async function carregar(){
      const atual=++geracao
      try{
        const todos=lista?lista.split(','):[]
        const selos:Selos={}
        for(let inicio=0;inicio<Math.max(1,todos.length);inicio+=200){
          const {data,error}=await supabase.rpc('selos_perfis',{p_ids:todos.slice(inicio,inicio+200),p_proprio:proprio&&inicio===0})
          if(error)throw error
          for(const item of data??[]){
            if(nivelSelo(item.nivel))selos[item.perfil_id??'proprio']=item.nivel
          }
        }
        if(ativo&&atual===geracao)setEstado({chave,selos})
      }catch{if(ativo&&atual===geracao)setEstado({chave,selos:{}})}
    }
    function atualizar(){if(document.visibilityState==='visible')void carregar()}
    void carregar()
    window.addEventListener('focus',atualizar)
    document.addEventListener('visibilitychange',atualizar)
    const timer=window.setInterval(atualizar,120000)
    return()=>{ativo=false;window.clearInterval(timer);window.removeEventListener('focus',atualizar);document.removeEventListener('visibilitychange',atualizar)}
  },[uid,lista,proprio,chave])
  return estado?.chave===chave?estado.selos:vazio
}

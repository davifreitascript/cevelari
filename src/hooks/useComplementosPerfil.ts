import { useEffect,useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { contaVerificada } from '../lib/acessoSite'
import { identificarSessao,supabase } from '../lib/supabase'
import { complementosPadrao, type ComplementosPerfil } from '../lib/complementosPerfil'
export function useComplementosPerfil(id:string,equipe:boolean,proprio:boolean,ativar=true) {
  const {session,mfaVerificado}=useAuth()
  const sessao=contaVerificada(session)?identificarSessao(session):null
  const chave=ativar&&sessao&&(!proprio||mfaVerificado)?JSON.stringify([sessao,id,equipe,proprio,mfaVerificado]):''
  const [estado,setEstado]=useState<{chave:string;dados:ComplementosPerfil|null;erro:boolean}|null>(null)
  const [versao,recarregar]=useState(0)
  useEffect(()=>{
    if(!chave)return
    let ativo=true
    void supabase.rpc('perfil_complementos_ler',{p_id:id,p_equipe:equipe,p_proprio:proprio}).then(({data,error})=>{
      if(ativo)setEstado({chave,dados:error?null:complementosPadrao(data),erro:Boolean(error)})
    },()=>{if(ativo)setEstado({chave,dados:null,erro:true})})
    return()=>{ativo=false}
  },[chave,id,equipe,proprio,versao])
  return {dados:estado?.chave===chave?estado.dados:null,erro:estado?.chave===chave&&estado.erro,carregando:Boolean(chave&&estado?.chave!==chave),recarregar:()=>recarregar(v=>v+1)}
}

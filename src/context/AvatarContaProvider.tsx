import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { AvatarContaContext, avatarVazio, type AvatarConta } from './AvatarContaContext'
import { contaVerificada } from '../lib/acessoSite'
import { avatarOficial, bucketPerfil, bucketPerfilAdmin } from '../lib/perfilFormando'
import { supabase, identificarSessao } from '../lib/supabase'
import { importarAvatarInicial } from '../lib/moderacaoPerfil'

type Registro = AvatarConta & { chave: string; origem: string | null; expira: number }

export function AvatarContaProvider({children}:{children:ReactNode}) {
  const {session, isAdmin, isModerador, isFormando, formandoId, mfaVerificado, adminLoading, moderadorLoading, formandoLoading, loading} = useAuth()
  const {pathname} = useLocation()
  const equipe = isAdmin || isModerador
  const id = contaVerificada(session) ? session?.user.id ?? '' : ''
  const formando = !equipe && isFormando ? formandoId : null
  const sessaoId=identificarSessao(session)
  const chave = id && sessaoId && !loading && !adminLoading && !moderadorLoading && !formandoLoading && mfaVerificado && (equipe || formando)
    ? [sessaoId, equipe ? (isAdmin?'admin':'moderador') : formando].join(':') : ''
  // Um único cache em memória, descartado na troca de identidade/permissão.
  const cache = useRef<Registro|null>(null)
  const [registro, setRegistro] = useState<Registro|null>(null)
  const [revisao, setRevisao] = useState(0)
  const tentativaImportacao = useRef('')
  const atualizar = useCallback((confirmado?:{perfilId:string;path:string|null})=>{
    if(confirmado)setRegistro(anterior=>anterior?.perfilId===confirmado.perfilId && anterior.path!==confirmado.path
      ? {...anterior,path:confirmado.path,foto:null,origem:null,expira:0} : anterior)
    setRevisao(v=>v+1)
  },[])
  useEffect(()=>{
    const foco=()=>{if(document.visibilityState==='visible')atualizar()}
    window.addEventListener('focus',foco)
    document.addEventListener('visibilitychange',foco)
    const timer=window.setInterval(foco,30000)
    return ()=>{window.removeEventListener('focus',foco);document.removeEventListener('visibilitychange',foco);window.clearInterval(timer)}
  },[atualizar])
  useEffect(()=>{
    if(cache.current?.chave!==chave)cache.current=null
    if(!chave){
      let ativo=true
      queueMicrotask(()=>{if(ativo)setRegistro(null)})
      return ()=>{ativo=false}
    }
    let ativo=true
    async function carregar(){
      try {
        let perfilId:string|null=null, nome:string|null=null, path:string|null=null, origem:string|null=null
        const bucket=equipe?bucketPerfilAdmin:bucketPerfil
        if(equipe){
          const {data:pid,error}=await supabase.rpc('meu_perfil_admin_id')
          if(error)throw error
          if(!ativo)return
          if(typeof pid==='string' && pid){
            const {data,error:falha}=await supabase.rpc('admin_perfil_meu')
            if(falha||data?.formando?.id!==pid)throw falha??new Error('Perfil indisponível')
            perfilId=pid; nome=data.formando.nome; path=data.perfil?.avatar_path??null
            origem=avatarOficial(path,pid,null,bucket)
          }
        }else if(formando){
          const [perfil,cadastro]=await Promise.all([
            supabase.from('perfis_formandos').select('avatar_path,nome_exibicao').eq('formando_id',formando).maybeSingle(),
            supabase.from('formandos').select('nome,foto_url').eq('id',formando).maybeSingle(),
          ])
          if(perfil.error||cadastro.error||!cadastro.data)throw new Error('Perfil indisponível')
          perfilId=formando;nome=perfil.data?.nome_exibicao??cadastro.data.nome;path=perfil.data?.avatar_path??null
          origem=avatarOficial(path,formando,cadastro.data.foto_url,bucket)
        }
        if(!ativo)return
        let foto:string|null=null, expira=0
        const anterior=cache.current
        if(origem && anterior?.chave===chave && anterior.origem===origem && anterior.expira>Date.now()+60000){
          foto=anterior.foto;expira=anterior.expira
        }else if(origem){
          const match=new URL(origem).pathname.match(/^\/storage\/v1\/object\/public\/(formandos|perfis-formandos|perfis-administradores)\/(.+)$/)
          if(match){
            const {data,error}=await supabase.storage.from(match[1]).createSignedUrl(decodeURIComponent(match[2]),300)
            if(!error&&data?.signedUrl){foto=data.signedUrl;expira=Date.now()+300000}
          }
        }
        if(!ativo)return
        const novo={chave,perfilId,nome,path,origem,foto,expira,pronto:true}
        cache.current=novo;setRegistro(novo)
        // Não enviar a URL Google do cliente; só o servidor sabe se houve cadastro inicial.
        if(perfilId && tentativaImportacao.current!==chave){
          tentativaImportacao.current=chave
          void importarAvatarInicial(bucket).catch(()=>{/* Importação opcional; perfil continua utilizável. */})
        }
      }catch{
        if(ativo){cache.current=null;setRegistro({...avatarVazio,chave,origem:null,expira:0})}
      }
    }
    void carregar()
    return ()=>{ativo=false}
  },[chave,equipe,formando,pathname,revisao])
  const valor=chave && registro?.chave===chave ? registro : avatarVazio
  return <AvatarContaContext.Provider value={{...valor,atualizar}}>{children}</AvatarContaContext.Provider>
}

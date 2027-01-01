import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { AvatarContaContext, avatarVazio, type AvatarConta } from './AvatarContaContext'
import { contaVerificada } from '../lib/acessoSite'
import { avatarOficial, bucketPerfil, bucketPerfilAdmin } from '../lib/perfilFormando'
import { supabase, identificarSessao } from '../lib/supabase'
import { cacheMidias } from '../lib/cacheMidias'
import { escopoMidias } from '../lib/midiasProtegidas'
import { importarAvatarInicial } from '../lib/moderacaoPerfil'

type Registro = AvatarConta & { chave: string }

export function AvatarContaProvider({children}:{children:ReactNode}) {
  const auth=useAuth()
  const escopo=escopoMidias(auth)
  useLayoutEffect(()=>{cacheMidias.ativar(escopo)},[escopo])
  const {session, isAdmin, isModerador, isFormando, formandoId, mfaVerificado, adminLoading, moderadorLoading, formandoLoading, loading} = auth
  const {pathname} = useLocation()
  const equipe = isAdmin || isModerador
  const id = contaVerificada(session) ? session?.user.id ?? '' : ''
  const formando = !equipe && isFormando ? formandoId : null
  const sessaoId=identificarSessao(session)
  const chave = id && sessaoId && !loading && !adminLoading && !moderadorLoading && !formandoLoading && mfaVerificado && (equipe || formando)
    ? [sessaoId, equipe ? (isAdmin?'admin':'moderador') : formando].join(':') : ''
  // O perfil oficial tem estado isolado por identidade; os bytes ficam em cacheMidias.
  const [registro, setRegistro] = useState<Registro|null>(null)
  const [revisao, setRevisao] = useState(0)
  const tentativaImportacao = useRef('')
  const atualizar = useCallback((confirmado?:{perfilId:string;path:string|null;capaPath:string|null;posicaoCapa:number})=>{
    if(confirmado)setRegistro(anterior=>anterior?.perfilId===confirmado.perfilId && anterior.chave===chave
      ? {...anterior,path:confirmado.path,capaPath:confirmado.capaPath,posicaoCapa:confirmado.posicaoCapa,foto:anterior.path===confirmado.path?anterior.foto:avatarOficial(confirmado.path,confirmado.perfilId,null,equipe?bucketPerfilAdmin:bucketPerfil)} : anterior)
    setRevisao(v=>v+1)
  },[chave,equipe])
  useEffect(()=>{
    if(!chave)return
    const foco=()=>{if(document.visibilityState==='visible')atualizar()}
    window.addEventListener('focus',foco)
    document.addEventListener('visibilitychange',foco)
    const timer=window.setInterval(foco,10000)
    return ()=>{window.removeEventListener('focus',foco);document.removeEventListener('visibilitychange',foco);window.clearInterval(timer)}
  },[atualizar,chave])
  useEffect(()=>{
    if(!chave){
      let ativo=true
      queueMicrotask(()=>{if(ativo)setRegistro(null)})
      return ()=>{ativo=false}
    }
    let ativo=true
    async function carregar(){
      try {
        let perfilId:string|null=null, nome:string|null=null, path:string|null=null, origem:string|null=null, capaPath:string|null=null, posicaoCapa=50
        const bucket=equipe?bucketPerfilAdmin:bucketPerfil
        if(equipe){
          const {data:pid,error}=await supabase.rpc('meu_perfil_admin_id')
          if(error)throw error
          if(!ativo)return
          if(typeof pid==='string' && pid){
            const {data,error:falha}=await supabase.rpc('admin_perfil_meu')
            if(falha||data?.formando?.id!==pid)throw falha??new Error('Perfil indisponível')
            perfilId=pid; nome=data.formando.nome; path=data.perfil?.avatar_path??null; capaPath=data.perfil?.capa_path??null; posicaoCapa=data.perfil?.posicao_capa??50
            origem=avatarOficial(path,pid,null,bucket)
          }
        }else if(formando){
          const [perfil,cadastro]=await Promise.all([
            supabase.from('perfis_formandos').select('avatar_path,nome_exibicao,capa_path,posicao_capa').eq('formando_id',formando).maybeSingle(),
            supabase.from('formandos').select('nome,foto_url').eq('id',formando).maybeSingle(),
          ])
          if(perfil.error||cadastro.error||!cadastro.data)throw new Error('Perfil indisponível')
          perfilId=formando;nome=perfil.data?.nome_exibicao??cadastro.data.nome;path=perfil.data?.avatar_path??null; capaPath=perfil.data?.capa_path??null; posicaoCapa=perfil.data?.posicao_capa??50
          origem=avatarOficial(path,formando,cadastro.data.foto_url,bucket)
        }
        if(!ativo)return
        // A referência oficial permanece estável; o componente protegido resolve os bytes por sessão.
        const foto=origem
        const novo={chave,perfilId,nome,path,foto,capaPath,posicaoCapa,pronto:true}
        setRegistro(anterior=>anterior?.chave===chave&&anterior.perfilId===perfilId&&anterior.nome===nome&&anterior.path===path&&anterior.foto===foto&&anterior.capaPath===capaPath&&anterior.posicaoCapa===posicaoCapa&&anterior.pronto?anterior:novo)
        // Não enviar a URL Google do cliente; só o servidor sabe se houve cadastro inicial.
        if(perfilId && tentativaImportacao.current!==chave){
          tentativaImportacao.current=chave
          void importarAvatarInicial(bucket).catch(()=>{/* Importação opcional; perfil continua utilizável. */})
        }
      }catch{
        if(ativo){setRegistro(anterior=>anterior?.chave===chave?anterior:{...avatarVazio,chave})}
      }
    }
    void carregar()
    return ()=>{ativo=false}
  },[chave,equipe,formando,pathname,revisao])
  const valor=chave && registro?.chave===chave ? registro : avatarVazio
  return <AvatarContaContext.Provider value={{...valor,atualizar}}>{children}</AvatarContaContext.Provider>
}

import { useAvatarConta } from '../context/AvatarContaContext'
import SeloVerificado from './SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { X, UserPlus, UserCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { avatarOficial, bucketPerfilAdmin } from '../lib/perfilFormando'
import ImagemProtegida from './ImagemProtegida'
import '../styles/perfil-social.css'
type Tipo='seguidores'|'seguindo'
type Resumo={seguidores:number;seguindo:number;eu_sigo:boolean;proprio:boolean}
type Pessoa={id:string;tipo?:'formando'|'administrador';nome:string;curso:string;foto_url:string|null;avatar_path:string|null;username:string|null}
type Lista={itens:Pessoa[];total:number;visitantes:number}

export default function SocialFormando({formandoId,permitirSeguir=false}:{formandoId:string|null;permitirSeguir?:boolean}){
  const {session,formandoId:meuId}=useAuth()
  const uid=session?.user.id
  const toast=useToast()
  const [resumo,setResumo]=useState<Resumo|null>(null)
  const [erro,setErro]=useState(false)
  const [tentativa,setTentativa]=useState(0)
  const [ocupado,setOcupado]=useState(false)
  const trava=useRef(false)
  const [tipo,setTipo]=useState<Tipo|null>(null)
  useEffect(()=>{
    if(!uid)return
    let ativo=true
    async function carregar(){
      try{
        const {data,error}=await supabase.rpc('social_resumo',{p_formando_id:formandoId})
        if(error||!data)throw error??new Error('Indisponível')
        if(ativo){setResumo(data as Resumo);setErro(false)}
      }catch{if(ativo){setErro(true);setResumo(null)}}
    }
    void carregar()
    return()=>{ativo=false}
  },[uid,formandoId,tentativa])
  async function alternar(){
    if(!formandoId||!resumo||trava.current||resumo.proprio||meuId===formandoId)return
    trava.current=true;setOcupado(true)
    try{
      const {data,error}=await supabase.rpc('social_seguir',{p_formando_id:formandoId,p_seguir:!resumo.eu_sigo})
      if(error||!data)throw error??new Error('Indisponível')
      setResumo(data as Resumo)
    }catch{toast('erro','Não foi possível confirmar a alteração. Tente novamente.');setTentativa(n=>n+1)}
    finally{trava.current=false;setOcupado(false)}
  }
  if(!uid)return null
  return <div className="cf-social">
    {resumo?<div className="cf-social-linha">
      {formandoId&&<button type="button" className="cf-social-contador" onClick={()=>setTipo('seguidores')}><strong>{resumo.seguidores}</strong> {resumo.seguidores===1?'seguidor':'seguidores'}</button>}
      <button type="button" className="cf-social-contador" onClick={()=>setTipo('seguindo')}><strong>{resumo.seguindo}</strong> seguindo</button>
      {permitirSeguir&&formandoId&&!resumo.proprio&&meuId!==formandoId&&<button type="button" aria-pressed={resumo.eu_sigo} disabled={ocupado} className={'cf-social-seguir'+(resumo.eu_sigo?' cf-social-seguindo':'')} onClick={()=>void alternar()}>{resumo.eu_sigo?<UserCheck size={16}/>:<UserPlus size={16}/>} {ocupado?'Aguarde…':resumo.eu_sigo?'Seguindo':'Seguir'}</button>}
    </div>:erro?<button type="button" className="cf-social-contador" onClick={()=>setTentativa(n=>n+1)}>Recarregar seguidores</button>:<span className="cf-social-carregando" role="status">Carregando seguidores…</span>}
    {tipo&&<ListaSocial key={formandoId??'visitante'} formandoId={formandoId} tipoInicial={tipo} fechar={()=>setTipo(null)}/>}
  </div>
}
function ListaSocial({formandoId,tipoInicial,fechar}:{formandoId:string|null;tipoInicial:Tipo;fechar:()=>void}){
  const conta=useAvatarConta()
  const dialog=useRef<HTMLDialogElement>(null)
  const [tipo,setTipo]=useState<Tipo>(tipoInicial)
  const [pagina,setPagina]=useState(0)
  const [estado,setEstado]=useState<{chave:string;data:Lista|null;erro:boolean}|null>(null)
  const [tentativa,setTentativa]=useState(0)
  const chave=tipo+':'+pagina+':'+tentativa
  const resultado=estado?.chave===chave?estado:null
  useLayoutEffect(()=>{dialog.current?.showModal()},[])
  useEffect(()=>{
    let ativo=true
    async function carregar(){
      try{
        const {data,error}=await supabase.rpc('social_listar',{p_formando_id:formandoId,p_tipo:tipo,p_offset:pagina*20})
        if(error||!data)throw error??new Error('Indisponível')
        if(ativo)setEstado({chave,data:data as Lista,erro:false})
      }catch{if(ativo)setEstado({chave,data:null,erro:true})}
    }
    void carregar()
    return()=>{ativo=false}
  },[formandoId,tipo,pagina,chave])
  function selecionar(t:Tipo){setTipo(t);setPagina(0)}
  const lista=resultado?.data
  const selos=useSelosVerificados(lista?.itens.map(p=>p.id)??[])
  return createPortal(<dialog className="cf-social-dialog" ref={dialog} aria-labelledby="cf-social-titulo" onCancel={e=>{e.preventDefault();fechar()}}>
    <header><h2 id="cf-social-titulo">{tipo==='seguidores'?'Seguidores':'Seguindo'}</h2><button type="button" aria-label="Fechar" className="cf-social-fechar" onClick={fechar}><X size={22}/></button></header>
    {formandoId&&<div className="cf-social-abas" aria-label="Relacionamentos"><button type="button" aria-pressed={tipo==='seguidores'} onClick={()=>selecionar('seguidores')}>Seguidores</button><button type="button" aria-pressed={tipo==='seguindo'} onClick={()=>selecionar('seguindo')}>Seguindo</button></div>}
    <div className="cf-social-conteudo">
      {!resultado?<p role="status">Carregando…</p>:resultado.erro?<button type="button" onClick={()=>setTentativa(n=>n+1)}>Tentar novamente</button>:lista&&<>
        {lista.visitantes>0&&<p className="cf-social-visitantes">{lista.visitantes} {lista.visitantes===1?'seguidor sem perfil público':'seguidores sem perfil público'}. A identidade dessas contas permanece privada.</p>}
        {lista.itens.length===0&&<p>{tipo==='seguidores'?'Nenhum perfil público nesta lista.':'Nenhum perfil seguido.'}</p>}
        <ul className="cf-social-pessoas">{lista.itens.map(p=>{
          const foto=conta.perfilId===p.id?conta.foto:avatarOficial(p.avatar_path,p.id,p.foto_url,p.tipo==='administrador'?bucketPerfilAdmin:undefined)
          return <li key={p.id}><Link to={(p.tipo==='administrador'?'/equipe/':'/formandos/')+p.id} onClick={fechar}><span className="cf-social-avatar">{foto?<ImagemProtegida tamanho={192} src={foto} alt="" loading="lazy"/>:p.nome.charAt(0).toUpperCase()}</span><span className="cf-social-identidade"><strong>{p.nome}<SeloVerificado nivel={selos[p.id]}/></strong>{p.username&&<span>@{p.username}</span>}{p.tipo!=='administrador'&&<span>{p.curso}</span>}</span><span className="cf-social-acessar">Acessar</span></Link></li>
        })}</ul>
        {lista.total>20&&<nav className="cf-social-paginas" aria-label="Páginas"><button type="button" aria-label="Anterior" disabled={pagina===0} onClick={()=>setPagina(p=>p-1)}><ChevronLeft size={20}/></button><span>{pagina+1} / {Math.ceil(lista.total/20)}</span><button type="button" aria-label="Próxima" disabled={(pagina+1)*20>=lista.total} onClick={()=>setPagina(p=>p+1)}><ChevronRight size={20}/></button></nav>}
      </>}
    </div>
  </dialog>,document.body)
}

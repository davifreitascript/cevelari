import EditorPerfilFormando from '../components/EditorPerfilFormando'
import { camposPerfil, perfilPrivadoPadrao, type Personalizacao, type PerfilPrivado } from '../lib/perfilFormando'
import '../styles/painel-motion.css'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'

interface Formando { id:string; nome:string; curso:string; mensagem:string|null; foto_url:string|null; entrada?:string|null }
export default function FormandoDashboard() {
  const { formandoId }=useAuth()
  return <PainelIndividual key={formandoId??'sem-formando'} formandoId={formandoId}/>
}
function PainelIndividual({formandoId}:{formandoId:string|null}) {
  const {signOut}=useAuth()
  const navigate=useNavigate()
  const notificar=useToast()
  const [formando,setFormando]=useState<Formando|null>(null)
  const [personalizacao,setPersonalizacao]=useState<Personalizacao|null>(null)
  const [privado,setPrivado]=useState<PerfilPrivado>(perfilPrivadoPadrao)
  const [perfilIndisponivel,setPerfilIndisponivel]=useState(false)
  const [loading,setLoading]=useState(true)
  const [tentativa,setTentativa]=useState(0)
  useEffect(()=>{
    let ativo=true
    async function load(){
      try{
        if(!formandoId)throw new Error('Cadastro indisponível')
        const {data,error}=await supabase.from('formandos').select('id,nome,curso,mensagem,foto_url').eq('id',formandoId).maybeSingle()
        if(error||!data)throw error??new Error('Cadastro indisponível')
        const [perfil,dadosPrivados,entrada]=await Promise.all([
          supabase.from('perfis_formandos').select(camposPerfil).eq('formando_id',formandoId).maybeSingle(),
          supabase.from('perfis_formandos_privados').select('nascimento,nome_alterado_em').eq('formando_id',formandoId).maybeSingle(),
          supabase.rpc('perfil_entrada',{p_formando_id:formandoId})
        ])
        if(!ativo)return
        setPersonalizacao(perfil.data??null);setPrivado(dadosPrivados.data??perfilPrivadoPadrao);setPerfilIndisponivel(Boolean(perfil.error||dadosPrivados.error));setFormando({...data,entrada:entrada.error?null:entrada.data})
        if(perfil.error||dadosPrivados.error)notificar('erro','Não foi possível carregar a personalização do perfil.')
      }catch{
        if(ativo){setFormando(null);notificar('erro','Não foi possível carregar seu cadastro.')}
      }finally{if(ativo)setLoading(false)}
    }
    void load()
    return()=>{ativo=false}
  },[formandoId,tentativa,notificar])
  async function handleLogout(){
    try{await signOut();navigate('/login',{replace:true})}
    catch{notificar('erro','Não foi possível encerrar sua sessão.')}
  }
  return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
    <PainelSidebar area="formando" onLogout={handleLogout}/>
    <main className="cv-painel min-w-0 flex-1 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        {loading?<div role="status" aria-label="Carregando seu painel"><Skeleton className="h-64 sm:h-80 w-full"/></div>:
          formando?<EditorPerfilFormando key={formando.id} formando={formando} inicial={personalizacao} privadoInicial={privado} indisponivel={perfilIndisponivel}/>:<div className="py-12 text-center"><button className="cf-botao" type="button" onClick={()=>{setLoading(true);setTentativa(t=>t+1)}}>Recarregar painel</button></div>}
      </div>
    </main>
  </div>
}

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAvatarConta } from '../context/AvatarContaContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import ModeradorSidebar from '../components/ModeradorSidebar'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'
import EditorPerfilFormando from '../components/EditorPerfilFormando'
import type { FormandoBase, Personalizacao, PerfilPrivado } from '../lib/perfilFormando'

type Dados = { formando:FormandoBase; perfil:Personalizacao; privado:PerfilPrivado; publicado:boolean }
export default function AdminPerfil({moderador=false}:{moderador?:boolean}){
  const {session}=useAuth()
  return <PainelPerfil key={session?.user.id ?? 'sem-sessao'} moderador={moderador}/>
}
function PainelPerfil({moderador}:{moderador:boolean}){
  const {signOut}=useAuth()
  const {atualizar}=useAvatarConta()
  const navigate=useNavigate()
  const toast=useToast()
  const [dados,setDados]=useState<Dados|null>(null)
  const [loading,setLoading]=useState(true)
  const [tentativa,setTentativa]=useState(0)
  useEffect(()=>{
    let ativo=true
    async function carregar(){
      try{
        const {data,error}=await supabase.rpc('admin_perfil_meu')
        if(error||!data)throw error??new Error('Indisponível')
        if(ativo){setDados(data as Dados);atualizar()}
      }catch{if(ativo)setDados(null)}
      finally{if(ativo)setLoading(false)}
    }
    void carregar();return()=>{ativo=false}
  },[tentativa,atualizar])
  async function sair(){try{await signOut();navigate('/login',{replace:true})}catch{toast('erro','Não foi possível encerrar a sessão.')}}
  return <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
    {moderador?<ModeradorSidebar/>:<PainelSidebar area="admin" onLogout={sair}/>}
    <main className="min-w-0 flex-1 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        {loading?<Skeleton className="h-80 w-full"/>:dados?<EditorPerfilFormando formando={dados.formando} inicial={dados.perfil} privadoInicial={dados.privado} indisponivel={false} administrador publicadoInicial={dados.publicado}/>:<div role="alert"><p>Não foi possível carregar seu perfil administrativo.</p><button className="cf-botao" onClick={()=>{setLoading(true);setTentativa(n=>n+1)}}>Tentar novamente</button></div>}
      </div>
    </main>
  </div>
}

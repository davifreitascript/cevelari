import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Skeleton from '../components/Skeleton'
import DenunciarPerfil from '../components/DenunciarPerfil'
import SocialFormando from '../components/SocialFormando'
import CartaoPerfilFormando from '../components/CartaoPerfilFormando'
import '../styles/diretorio-formandos.css'
import type { FormandoBase, Personalizacao } from '../lib/perfilFormando'

type Dados={formando:FormandoBase;perfil:Personalizacao}
export default function PerfilAdmin(){
  const {id}=useParams()
  return <Perfil key={id} id={id??''}/>
}
function Perfil({id}:{id:string}){
  const [dados,setDados]=useState<Dados|null>(null)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    let ativo=true
    async function carregar(){
      try{
        const {data,error}=await supabase.rpc('admin_perfil_publico',{p_id:id})
        if(!error&&ativo&&data)setDados(data as Dados)
      }catch{/* Não expor detalhes internos. */}
      finally{if(ativo)setLoading(false)}
    }
    void carregar();return()=>{ativo=false}
  },[id])
  return <main className="cv-diretorio min-h-screen p-4 sm:p-8"><div className="mx-auto max-w-5xl">
    <Link to="/equipe" className="cv-diretorio-equipe inline-block mb-4">← Equipe Celevari</Link>
    {loading?<Skeleton className="h-80 w-full"/>:dados?<><CartaoPerfilFormando formando={dados.formando} perfil={dados.perfil} administrador social={<SocialFormando formandoId={id} permitirSeguir/>}/><DenunciarPerfil perfil={id}/></>:<p role="status" className="py-12 text-center">Perfil indisponível.</p>}
  </div></main>
}

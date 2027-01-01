import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, Gift, Pencil } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import DenunciarPerfil from '../components/DenunciarPerfil'
import SocialFormando from '../components/SocialFormando'
import CartaoPerfilFormando from '../components/CartaoPerfilFormando'
import Skeleton from '../components/Skeleton'
import { camposPerfil, type FormandoBase, type Personalizacao } from '../lib/perfilFormando'

export default function PerfilFormando() {
  const { id } = useParams()
  return <PerfilIndividual key={id ?? ''} id={id ?? ''}/>
}
function PerfilIndividual({id}:{id:string}) {
  const { formandoId } = useAuth()
  const [destinoEquipe,setDestinoEquipe]=useState<string|null>(null)
  const [formando,setFormando] = useState<FormandoBase|null>(null)
  const [perfil,setPerfil] = useState<Personalizacao|null>(null)
  const [falhaPerfil,setFalhaPerfil] = useState(false)
  const [loading,setLoading] = useState(true)
  const [erro,setErro] = useState('')
  useEffect(()=>{
    let ativo=true
    async function carregar(){
      try {
        if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('ID inválido')
        const {data:destino,error:falhaDestino}=await supabase.rpc('perfil_formando_canonico',{p_id:id})
        if(falhaDestino)throw falhaDestino
        if(destino?.equipe){
          if(ativo){if(destino.perfil_id)setDestinoEquipe(destino.perfil_id);else setErro('Este perfil não está disponível.')}
          return
        }
        const { data,error } = await supabase.rpc('listar_formandos_publicos').eq('id',id).maybeSingle()
        if (error || !data) throw error ?? new Error('Não encontrado')
        const resultado = await supabase.from('perfis_formandos').select(camposPerfil).eq('formando_id',id).maybeSingle()
        if (!ativo) return
        setFormando(data as FormandoBase); setPerfil(resultado.data ?? null);setFalhaPerfil(Boolean(resultado.error))
      } catch { if(ativo) setErro('Este perfil não está disponível.') }
      finally { if(ativo) setLoading(false) }
    }
    void carregar(); return ()=>{ativo=false}
  },[id])
  if(destinoEquipe)return <Navigate to={'/equipe/'+destinoEquipe} replace/>
  return <main className="min-h-screen bg-[#f5f1e9] px-4 py-8 sm:px-8 sm:py-12">
    <div className="mx-auto max-w-4xl">
      <Link to="/formandos" className="mb-6 inline-flex items-center gap-2 text-sm text-[#686157]"><ArrowLeft size={18}/> Todos os formandos</Link>
      {loading ? <Skeleton className="h-80 w-full"/> : erro || !formando ? <p role="alert" className="py-12 text-center text-[#686157]">{erro}</p> : <><CartaoPerfilFormando formando={formando} perfil={perfil} ocultarAvatar={falhaPerfil} social={<SocialFormando formandoId={id} permitirSeguir/>} acoes={<>
        {formandoId===id && <Link to="/formando/painel" className="cf-botao cf-botao-editar"><Pencil size={15}/> Editar perfil</Link>}
        <Link to={'/presentes?formando='+encodeURIComponent(id)} className="cf-botao cf-botao-principal"><Gift size={16}/> Lista de presentes</Link>
      </>}/>{formandoId!==id&&<DenunciarPerfil perfil={id}/>}</>}
    </div>
  </main>
}

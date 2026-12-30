import ImagemProtegida from '../components/ImagemProtegida'
import '../styles/painel-motion.css'
import { useEffect, useState } from 'react'
import { Gift, KeyRound, ChevronRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'
import MercadoPagoResumo from '../components/MercadoPagoResumo'
import IndicadoresPixDireto from '../components/IndicadoresPixDireto'

interface Formando {
  id: string
  nome: string
  curso: string
  mensagem: string | null
  foto_url: string
}

export default function FormandoDashboard() {
  const { signOut, formandoId, mfaVerificado } = useAuth()
  const navigate = useNavigate()

  const [formando, setFormando] = useState<Formando | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadFormando() {
      if (!formandoId) {
        setError('Não foi possível identificar seu cadastro.')
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('formandos')
        .select('id, nome, curso, mensagem, foto_url')
        .eq('id', formandoId)
        .maybeSingle()

      if (error || !data) {
        setError('Não foi possível carregar seus dados.')
      } else {
        setFormando(data)
      }

      setLoading(false)
    }

    loadFormando()
  }, [formandoId])

  async function handleLogout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      setError('Não foi possível encerrar sua sessão.')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
        <PainelSidebar area="formando" onLogout={handleLogout} />
        <main className="cv-painel flex-1 min-w-0 p-5 sm:p-8 md:p-10">
          <span role="status" className="sr-only">Carregando seu painel...</span>
          <div aria-hidden="true">
            <div className="mb-10">
              <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">Painel individual</p>
              <Skeleton className="h-9 sm:h-10 w-full max-w-sm !bg-[#363636]" />
              <p className="text-gray-400 text-sm mt-3">Gerencie suas informações e sua lista de presentes.</p>
            </div>
            <section className="border border-[#c5a46d]/20 bg-[#181818] p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <Skeleton className="w-32 h-32 shrink-0 !rounded-full !bg-[#363636]" />
                <div className="w-full max-w-xl flex flex-col items-center sm:items-start">
                  <Skeleton className="h-8 w-3/4 !bg-[#363636]" />
                  <Skeleton className="mt-2 h-6 w-1/2 !bg-[#363636]" />
                  <Skeleton className="mt-4 h-5 w-full !bg-[#363636]" />
                  <Skeleton className="mt-1 h-5 w-2/3 !bg-[#363636]" />
                </div>
              </div>
            </section>
            <section className="mt-8 border border-[#c5a46d]/20 bg-[#181818] p-6 sm:p-8">
              <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">Financeiro</p>
              <h3 className="text-xl font-serif mb-3">Recebimento de presentes</h3>
              <p className="text-gray-400 text-sm mb-6 max-w-xl">Gerencie suas chaves e acompanhe os recebimentos Pix diretos.</p>
               <Skeleton className="h-11 w-48 max-w-full !bg-[#363636]" />
            </section>
          </div>
        </main>
      </div>
    )
  }

  if (!formando) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center p-6">
        <p className="text-red-400">
          {error || 'Cadastro não encontrado.'}
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">

      <PainelSidebar
        area="formando"
        onLogout={handleLogout} />

      <main className="cv-painel min-w-0 flex-1 p-4 sm:p-8">
        <div className="mx-auto max-w-5xl">
          <header className="flex items-center gap-3 py-2">
            <ImagemProtegida src={formando.foto_url} alt="" className="size-12 sm:size-16 rounded-full object-cover ring-1 ring-[#c5a46d]/40"/>
            <div className="min-w-0 break-words">
              <h1 className="font-serif text-2xl sm:text-3xl">{formando.nome}</h1>
              <p className="text-sm text-stone-400">{formando.curso}</p>
            </div>
          </header>
          {formando.mensagem && <details className="text-sm text-stone-400">
            <summary className="cursor-pointer py-3 text-[#d7ba85]">Minha mensagem</summary>
            <p className="whitespace-pre-line break-words pb-3">{formando.mensagem}</p>
          </details>}
          {error && <p role="alert" className="my-4 text-red-400">{error}</p>}
          <nav aria-label="Atalhos do formando" className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#181818]">
            {[{to:'/formando/presentes',label:'Presentes e recebimentos',Icon:Gift},{to:'/formando/pix',label:'Minhas chaves Pix',Icon:KeyRound}].map(({to,label,Icon})=>(
              <Link key={to} to={to} className="flex items-center gap-3 px-4 py-4 text-sm text-stone-100 transition-colors hover:text-[#d7ba85]">
                <Icon size={18} className="text-[#c5a46d]" aria-hidden="true"/>{label}
                <ChevronRight className="ml-auto text-stone-500" size={16} aria-hidden="true"/>
              </Link>
            ))}
          </nav>
          <IndicadoresPixDireto admin={false} autorizado={mfaVerificado === true} identidade={formandoId ?? ''} />
          {mfaVerificado === true && <MercadoPagoResumo key={formandoId ?? ''} />}
        </div>
      </main>
    </div>
  )
}

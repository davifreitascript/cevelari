import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'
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
        <main className="flex-1 min-w-0 p-5 sm:p-8 md:p-10">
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

      <main className="flex-1 min-w-0 p-5 sm:p-8 md:p-10">

        <div className="mb-10">
          <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">
            Painel individual
          </p>

          <h2 className="text-white text-3xl sm:text-4xl font-serif">
            Olá, {formando.nome}
          </h2>

          <p className="text-gray-400 text-sm mt-3">
            Gerencie suas informações e sua lista de presentes.
          </p>
        </div>

        {error && (
          <p className="text-red-400 mb-6">{error}</p>
        )}

        <section className="border border-[#c5a46d]/20 bg-[#181818] p-5 sm:p-8">

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">

            <img
              src={formando.foto_url}
              alt={`Foto de ${formando.nome}`}
              className="w-32 h-32 rounded-full object-cover border-2 border-[#c5a46d]/40"
            />

            <div className="text-center sm:text-left">
              <h3 className="text-2xl font-serif text-[#c5a46d]">
                {formando.nome}
              </h3>

              <p className="text-gray-300 mt-2">
                {formando.curso}
              </p>

              {formando.mensagem && (
                <p className="text-gray-400 text-sm mt-4 max-w-xl">
                  {formando.mensagem}
                </p>
              )}
            </div>

          </div>

        </section>


        <section className="mt-8 border border-[#c5a46d]/20 bg-[#181818] p-6 sm:p-8">

          <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">
            Financeiro
          </p>

          <h3 className="text-xl font-serif mb-3">
            Recebimento de presentes
          </h3>

          <p className="text-gray-400 text-sm mb-6 max-w-xl">
            Gerencie suas chaves e acompanhe os recebimentos Pix diretos.
          </p>

          <div className="mb-5 rounded-md border border-[#c5a46d]/25 p-5">
            <h4 className="font-medium text-sm text-[#c5a46d]">Chaves Pix</h4>
            <p className="mt-2 mb-4 text-gray-400 text-sm">
              Cadastre e gerencie suas chaves para o recebimento direto de presentes.
            </p>
            <button
              type="button"
              onClick={() => navigate('/formando/pix')}
              className="border border-[#c5a46d]/50 px-5 py-3 text-sm text-[#d7ba85] hover:bg-[#c5a46d] hover:text-[#111111] transition"
            >
              Gerenciar chaves Pix
            </button>
          </div>

          <button type="button" onClick={() => navigate('/formando/presentes')} className="border border-[#c5a46d]/50 px-5 py-3 text-sm text-[#d7ba85]">Acompanhar recebimentos</button>
        </section>
        <IndicadoresPixDireto admin={false} autorizado={mfaVerificado === true} identidade={formandoId ?? ''} />
      </main>
    </div>
  )
}
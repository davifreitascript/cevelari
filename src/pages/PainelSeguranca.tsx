import ExcluirConta from '../components/ExcluirConta'
import '../styles/painel-motion.css'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import SegurancaConta from '../components/SegurancaConta'
import AdminBreadcrumb from '../components/admin/AdminBreadcrumb'

interface PainelSegurancaProps {
  area: 'admin' | 'formando'
}

export default function PainelSeguranca({
  area,
}: PainelSegurancaProps) {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()

  const [erro, setErro] = useState('')

  async function handleLogout() {
    setErro('')

    try {
      await signOut()
      navigate(`/${area}/login`, { replace: true })
    } catch {
      setErro('Não foi possível encerrar a sessão.')
    }
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">

      <PainelSidebar
        area={area}
        onLogout={handleLogout}
      />

      <main className="cv-painel flex-1 min-w-0 p-5 sm:p-8 md:p-10">

        <div className="mb-10">

          {area === 'admin' ? (
            <div className="mb-3">
              <AdminBreadcrumb />
            </div>
          ) : (
            <div className="flex items-center gap-2 mb-3">

              <ShieldCheck
                size={18}
                strokeWidth={1.7}
                className="text-[#c5a46d]"
              />

              <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs">
                Proteção da conta
              </p>

            </div>
          )}

          <h2 className="text-white text-3xl sm:text-4xl font-serif">
            Segurança da conta
          </h2>

          <p className="text-gray-400 text-sm mt-3">
            Gerencie suas configurações de segurança
            e proteja o acesso à sua conta.
          </p>

        </div>

        {erro && (
          <p role="alert" className="text-red-400 text-sm mb-6">
            {erro}
          </p>
        )}

        <div className="max-w-4xl space-y-6">

          <section
            data-cv-entrada=""
            aria-labelledby="informacoes-conta"
            className="rounded-xl border border-[#c5a46d]/20 bg-[#181818] p-5 sm:p-7"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#c5a46d]/10 text-[#c5a46d]">
                <UserRound size={23} strokeWidth={1.7} aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <h3 id="informacoes-conta" className="text-lg font-medium">
                  Informações da conta
                </h3>
                <p className="mt-1 text-sm text-gray-400">
                  Dados da sua conta atual.
                </p>
              </div>
            </div>

            <dl className="mt-6 grid gap-5 border-t border-white/10 pt-5 sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-gray-400">E-mail de acesso</dt>
                <dd className="mt-2 break-all text-sm text-gray-100">
                  {session?.user.email || 'Não disponível'}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-gray-400">Área de acesso</dt>
                <dd className="mt-2 text-sm text-[#c5a46d]">
                  {area === 'admin' ? 'Administração' : 'Formando'}
                </dd>
              </div>
            </dl>
          </section>

          <SegurancaConta />
          <ExcluirConta />

        </div>

      </main>

    </div>
  )
}

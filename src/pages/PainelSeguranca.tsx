
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import SegurancaConta from '../components/SegurancaConta'

interface PainelSegurancaProps {
  area: 'admin' | 'formando'
}

export default function PainelSeguranca({
  area,
}: PainelSegurancaProps) {
  const { signOut } = useAuth()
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

      <main className="flex-1 min-w-0 p-5 sm:p-8 md:p-10">

        <div className="mb-10">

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

          <h2 className="text-white text-3xl sm:text-4xl font-serif">
            Segurança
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

          <SegurancaConta />

        </div>

      </main>

    </div>
  )
}
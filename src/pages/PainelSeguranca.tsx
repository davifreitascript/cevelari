import ExcluirConta from '../components/ExcluirConta'
import '../styles/painel-motion.css'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import SegurancaConta from '../components/SegurancaConta'
import AdminBreadcrumb from '../components/admin/AdminBreadcrumb'

interface PainelSegurancaProps {
  area: 'admin' | 'formando' | 'moderador'
}

export default function PainelSeguranca({ area }: PainelSegurancaProps) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [erro, setErro] = useState('')

  async function handleLogout() {
    setErro('')
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      setErro('Não foi possível encerrar a sessão.')
    }
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area={area} onLogout={handleLogout} />
      <main className="cv-painel cv-seg-pagina flex-1 min-w-0 p-5 sm:p-8 md:p-10">
        <div className="cv-seg-conteudo">
          <header className="cv-seg-cabecalho">
            {area === 'admin' ? <AdminBreadcrumb /> : <p className="cv-seg-trilha">Minha conta / Segurança</p>}
            <h1>Segurança da conta</h1>
            <p>Gerencie suas credenciais e métodos de proteção.</p>
          </header>
          {erro && <p role="alert" className="cv-seg-feedback cv-seg-feedback--erro">{erro}</p>}
          <SegurancaConta />
          <section className="cv-seg-exclusao" aria-label="Gerenciamento da conta">
            <h2 className="cv-seg-rotulo">Gerenciamento da conta</h2>
            <ExcluirConta />
          </section>
        </div>
      </main>
    </div>
  )
}

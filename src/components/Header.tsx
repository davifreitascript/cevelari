import MonogramaCelevari from './MonogramaCelevari'
import ThemeToggle from '../components/ThemeToggle'
import CentralNotificacoes from './CentralNotificacoes'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { contaVerificada } from '../lib/acessoSite'
import AvatarContaHeader from './AvatarContaHeader'

function Header() {
  const [rolado, setRolado] = useState(() => window.scrollY > 60)

  const location = useLocation()
  const inicio = location.pathname === '/'
  const transparente = inicio && !rolado
  const compacto = rolado

  useEffect(() => {
    function verificarRolagem() {
      setRolado(window.scrollY > 60)
    }

    verificarRolagem()
    window.addEventListener('scroll', verificarRolagem, { passive: true })
    return () => window.removeEventListener('scroll', verificarRolagem)
  }, [location.pathname])

  const {
    session,
    loading,
    isAdmin,
    isModerador,
    moderadorLoading,
    adminLoading,
    isFormando,
    formandoLoading,
  } = useAuth()

  const verificando =
    loading ||
    (!!session && (adminLoading || moderadorLoading || formandoLoading))

  const conta = session && isAdmin
    ? {
      label: 'Painel administrativo',
      to: '/admin',
    }
    : session && isModerador ? {label:'Painel de moderação',to:'/moderador'}
    : session && isFormando
      ? {
        label: 'Minha conta',
        to: '/formando/painel',
      }
      : session ? { label: 'Minha conta', to: '/conta' }
      : {
        label: 'Entrar',
        to: '/login',
      }

  return (
    <header
      className={`w-full border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 motion-reduce:transition-none ${
        transparente
          ? 'border-transparent bg-transparent'
          : 'border-[#c6a66a]/20 bg-[#171614]/95 backdrop-blur-md shadow-md'
      }`}
    >

      <nav
        aria-label="Navegação principal"
        className={`cv-public-nav mx-auto flex max-w-7xl items-center justify-between px-6 lg:px-10 transition-[height] duration-300 motion-reduce:transition-none ${compacto ? 'h-[64px]' : 'h-[76px]'}`}
      >

        {/* Marca */}
        <Link
          to="/"
          className="font-serif text-2xl tracking-[0.12em] text-white"
        >
          <span className="cv-marca"><MonogramaCelevari className="text-[#c6a66a]" /><span>Celevari<span className="text-[#c6a66a]">.</span></span></span>
        </Link>
        <div className="cv-header-actions" aria-label="Ações da conta e do site">
          <ThemeToggle />
          {contaVerificada(session) && <CentralNotificacoes />}
          <span className="cv-header-actions-divider" aria-hidden="true" />
          {verificando ? (
            <div className="cv-header-conta" role="status" aria-label="Verificando conta"><LoaderCircle size={18} className="animate-spin" /></div>
          ) : (
            <Link to={conta.to} className="cv-header-conta" aria-label={conta.label} data-tooltip={conta.label}>
              <AvatarContaHeader />
            </Link>
          )}
        </div>
      </nav>
    </header>
  )
}

export default Header
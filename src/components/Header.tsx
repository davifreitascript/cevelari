import MonogramaCelevari from './MonogramaCelevari'
import ThemeToggle from '../components/ThemeToggle'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { UserRound, LoaderCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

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
    adminLoading,
    isFormando,
    formandoLoading,
  } = useAuth()

  const verificando =
    loading ||
    (!!session && (adminLoading || formandoLoading))

  const conta = session && isAdmin
    ? {
      label: 'Painel administrativo',
      to: '/admin',
    }
    : session && isFormando
      ? {
        label: 'Minha conta',
        to: '/formando/painel',
      }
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
        className={`mx-auto flex max-w-7xl items-center justify-between px-6 lg:px-10 transition-[height] duration-300 motion-reduce:transition-none ${compacto ? 'h-[64px]' : 'h-[76px]'}`}
      >

        {/* Marca */}
        <Link
          to="/"
          className="font-serif text-2xl tracking-[0.12em] text-white"
        >
          <span className="cv-marca"><MonogramaCelevari className="text-[#c6a66a]" /><span>Celevari<span className="text-[#c6a66a]">.</span></span></span>
        </Link>
          <ThemeToggle />

        {/* Navegação desktop */}
        <div className="hidden items-center gap-6 lg:flex">

          {/* Acesso à conta */}
          {verificando ? (
            <div
              role="status"
              aria-label="Verificando conta"
              className="ml-2 flex h-10 items-center justify-center px-5 text-[#c6a66a]"
            >
              <LoaderCircle
                size={16}
                className="animate-spin"
              />
            </div>
          ) : (
            <Link
              to={conta.to}
              className="ml-2 inline-flex items-center gap-2 rounded-md border border-[#c6a66a]/50 px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#c6a66a] transition-all duration-200 hover:border-[#c6a66a] hover:bg-[#c6a66a]/10"
            >
              <UserRound size={15} aria-hidden="true" />
              {conta.label}
            </Link>
          )}
        </div>

        {/* Controles mobile */}
        <div className="flex items-center gap-4 lg:hidden">

          {verificando ? (
            <LoaderCircle
              size={20}
              role="status"
              aria-label="Verificando conta"
              className="animate-spin text-[#c6a66a]"
            />
          ) : (
            <Link
              to={conta.to}
              aria-label={conta.label}
              title={conta.label}
              className="flex h-10 w-10 items-center justify-center rounded-md border border-[#c6a66a]/40 text-[#c6a66a] transition hover:bg-[#c6a66a]/10"
            >
              <UserRound size={19} aria-hidden="true" />
            </Link>
          )}
        </div>
      </nav>
    </header>
  )
}

export default Header
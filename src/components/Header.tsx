import { useEffect, useState, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { UserRound, Menu, X, LoaderCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const links = [
  { label: 'Início', to: '/' },
  { label: 'Turma', to: '/turma' },
  { label: 'Formandos', to: '/formandos' },
  { label: 'Galeria', to: '/galeria' },
  { label: 'Presentes', to: '/presentes' },
]

function Header() {
  const [menuAberto, setMenuAberto] = useState(false)
  const [rolado, setRolado] = useState(() => window.scrollY > 60)
  const headerRef = useRef<HTMLElement>(null)

  const location = useLocation()
  const inicio = location.pathname === '/'
  const transparente = inicio && !rolado && !menuAberto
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
        to: '/formando/login',
      }

  useEffect(() => {
    setMenuAberto(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuAberto) return

    function fecharComEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuAberto(false)
      }
    }

    window.addEventListener('keydown', fecharComEscape)

    return () => {
      window.removeEventListener('keydown', fecharComEscape)
    }
  }, [menuAberto])

  useEffect(() => {
    if (!menuAberto) return

    function fecharAoClicarFora(event: PointerEvent) {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setMenuAberto(false)
      }
    }

    document.addEventListener('pointerdown', fecharAoClicarFora)

    return () => {
      document.removeEventListener('pointerdown', fecharAoClicarFora)
    }
  }, [menuAberto])

  return (
    <header
      ref={headerRef} 
      className={`fixed left-0 top-0 z-50 w-full border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 motion-reduce:transition-none ${
        transparente
          ? 'border-transparent bg-transparent'
          : menuAberto
            ? 'border-[#c6a66a]/20 bg-[#171614] shadow-md'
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
          onClick={() => setMenuAberto(false)}
          className="font-serif text-2xl tracking-[0.12em] text-white"
        >
          Celevari<span className="text-[#c6a66a]">.</span>
        </Link>

        {/* Navegação desktop */}
        <div className="hidden items-center gap-6 lg:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `text-[10px] uppercase tracking-[0.16em] transition ${isActive
                  ? 'text-[#c6a66a]'
                  : 'text-white/70 hover:text-[#c6a66a]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}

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
              onClick={() => setMenuAberto(false)}
              className="flex h-10 w-10 items-center justify-center rounded-md border border-[#c6a66a]/40 text-[#c6a66a] transition hover:bg-[#c6a66a]/10"
            >
              <UserRound size={19} aria-hidden="true" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuAberto(!menuAberto)}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuAberto}
            aria-controls="menu-mobile"
            className="flex h-10 w-10 items-center justify-center text-white/80 transition hover:text-[#c6a66a]"
          >
            {menuAberto ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>

      </nav>

      {/* Menu mobile */}
      {menuAberto && (
        <nav
          id="menu-mobile"
          aria-label="Navegação mobile"
          className={`overflow-y-auto border-t border-white/10 bg-[#171614] px-6 pb-6 pt-3 lg:hidden ${compacto ? 'max-h-[calc(100dvh-65px)]' : 'max-h-[calc(100dvh-77px)]'}`}
        >
          <div className="flex flex-col">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMenuAberto(false)}
                className={({ isActive }) =>
                  `border-b border-white/5 py-4 text-xs uppercase tracking-[0.16em] transition ${isActive
                    ? 'text-[#c6a66a]'
                    : 'text-white/70 hover:text-[#c6a66a]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          {!verificando && (
            <Link
              to={conta.to}
              onClick={() => setMenuAberto(false)}
              className="mt-6 flex items-center justify-center gap-2 rounded-md border border-[#c6a66a]/50 px-5 py-3.5 text-xs font-medium uppercase tracking-[0.12em] text-[#c6a66a] transition hover:bg-[#c6a66a]/10"
            >
              <UserRound size={17} aria-hidden="true" />
              {conta.label}
            </Link>
          )}
        </nav>
      )}

    </header>
  )
}

export default Header
import ThemeToggle from '../components/ThemeToggle'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import {
  LayoutDashboard,
  GraduationCap,
  UserPlus,
  Images,
  Link2,
  Gift,
  Headset,
  ShieldCheck,
  Globe,
  LogOut,
  Menu,
  X,
  ChevronRight, KeyRound,
} from 'lucide-react'

interface PainelSidebarProps {
  area: 'admin' | 'formando'
  onLogout: () => void | Promise<void>
}

export default function PainelSidebar({
  area,
  onLogout,
}: PainelSidebarProps) {
  const menu = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)')
    const fechar = () => { if (desktop.matches) menu.current?.close() }
    desktop.addEventListener('change', fechar)
    return () => desktop.removeEventListener('change', fechar)
  }, [])
  const [saindo, setSaindo] = useState(false)

  const admin = area === 'admin'

  const itens = admin
    ? [
      {
        titulo: 'Visão geral',
        rota: '/admin',
        icone: LayoutDashboard,
      },
      {
        titulo: 'Formandos',
        rota: '/admin/formandos',
        icone: GraduationCap,
      },
      {
        titulo: 'Solicitações',
        rota: '/admin/solicitacoes-cadastro',
        icone: UserPlus,
      },
      {
        titulo: 'Links de cadastro',
        rota: '/admin/links-cadastro',
        icone: Link2,
      },
      {
        titulo: 'Turma e galeria', rota: '/admin/conteudo', icone: Images,
      },
      {
        titulo: 'Atendimentos',
        rota: '/admin/atendimentos',
        icone: Headset,
      },
    ]
    : [
      {
        titulo: 'Visão geral',
        rota: '/formando/painel',
        icone: LayoutDashboard,
      },
      {
        titulo: 'Meus presentes',
        rota: '/formando/presentes',
        icone: Gift,
      },
      {
        titulo: 'Minhas chaves Pix',
        rota: '/formando/pix',
        icone: KeyRound,
      },
    ]

  const rotaSeguranca = admin
    ? '/admin/seguranca'
    : '/formando/seguranca'

  async function handleLogout() {
    if (saindo) return

    setSaindo(true)

    try {
      await onLogout()
    } finally {
      setSaindo(false)
    }
  }

  const classeItem =
    'flex items-center gap-3 px-4 py-3 rounded-md text-sm transition-colors'

  const navegacao = <>
          <nav
            aria-label="Navegação do painel"
            className="flex-1"
          >

            <p className="px-4 mb-3 text-[10px] uppercase tracking-[0.2em] text-gray-500">
              Gerenciamento
            </p>

            <div className="space-y-1">

              {itens.map((item) => (
                <NavLink
                  key={item.rota}
                  to={item.rota}
                  end
                  onClick={() => menu.current?.close()}
                  className={({ isActive }) =>
                    `${classeItem} ${isActive
                      ? 'bg-[#c5a46d]/10 text-[#c5a46d]'
                      : 'text-gray-400 hover:bg-white/5 hover:text-[#c5a46d]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icone
                        size={19}
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />

                      <span className="flex-1">
                        {item.titulo}
                      </span>

                      {isActive && (
                        <ChevronRight size={15} aria-hidden="true" />
                      )}
                    </>
                  )}
                </NavLink>
              ))}

            </div>

            <div className="border-t border-white/10 my-6" />

            <p className="px-4 mb-3 text-[10px] uppercase tracking-[0.2em] text-gray-500">
              Conta
            </p>

            <div className="space-y-1">

              <NavLink
                to={rotaSeguranca}
                end
                onClick={() => menu.current?.close()}
                className={({ isActive }) =>
                  `${classeItem} ${isActive
                    ? 'bg-[#c5a46d]/10 text-[#c5a46d]'
                    : 'text-gray-400 hover:bg-white/5 hover:text-[#c5a46d]'
                  }`
                }
              >
                <ShieldCheck size={19} strokeWidth={1.7} aria-hidden="true" />
                Segurança
              </NavLink>

              <Link
                to="/"
                onClick={() => menu.current?.close()}
                className={`${classeItem} text-gray-400 hover:bg-white/5 hover:text-[#c5a46d]`}
              >
                <Globe size={19} strokeWidth={1.7} aria-hidden="true" />
                Ver site
              </Link>

            </div>

          </nav>

          {/* Encerrar sessão */}

          <div className="border-t border-white/10 pt-4 mt-8">

            <button
              type="button"
              onClick={() => { menu.current?.close(); void handleLogout() }}
              disabled={saindo}
              className={`${classeItem} w-full text-gray-400 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50`}
            >
              <LogOut size={19} strokeWidth={1.7} aria-hidden="true" />

              {saindo ? 'Saindo...' : 'Sair da conta'}

            </button>

          </div>


  </>

  return (
    <aside data-painel={area}
      className="
        w-full md:w-64 md:shrink-0
        bg-[#181818]
        border-b md:border-b-0 md:border-r
        border-[#c5a46d]/20
        flex flex-col
      "
    >
      <div className="md:sticky md:top-0 md:h-screen md:overflow-y-auto flex flex-col">

        {/* Identidade visual */}

        <div className="flex items-center justify-between h-14 px-4 md:h-auto md:p-7 md:mb-4">

          <Link to="/" className="block">

            <h1 className="text-[#c5a46d] text-lg md:text-2xl font-serif tracking-widest">
              CELEVARI
            </h1>

            <p className="hidden md:block text-gray-500 uppercase tracking-[0.2em] text-[10px] mt-2">
              {admin ? 'Administração' : 'Área do formando'}
            </p>

          </Link>
          <ThemeToggle />

          <button type="button" onClick={() => menu.current?.showModal()}
            className="md:hidden flex items-center gap-2 min-h-11 text-sm text-stone-300"
            aria-haspopup="dialog" aria-controls="menu-painel">
            {admin ? 'Admin' : 'Formando'} <Menu size={20} aria-hidden="true" />
          </button>
          <dialog ref={menu} id="menu-painel" aria-label="Menu do painel"
            onClick={e => { if (e.target === e.currentTarget) menu.current?.close() }}
            className="m-auto mb-0 w-full max-w-lg max-h-[90dvh] rounded-t-2xl bg-[#181818] text-white backdrop:bg-black/65">
            <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between py-2 pl-4">
                <strong>{admin ? 'Administração' : 'Área do formando'}</strong>
                <button type="button" aria-label="Fechar menu" className="grid size-11 place-items-center" onClick={() => menu.current?.close()}><X size={20}/></button>
              </div>
              {navegacao}
            </div>
          </dialog>
        </div>

        <div className="hidden md:flex flex-col flex-1 px-4 pb-6">
          {navegacao}
          <p className="text-gray-600 text-[10px] text-center mt-5 tracking-wider">
            © {new Date().getFullYear()} CELEVARI
          </p>

        </div>

      </div>

    </aside>
  )
}
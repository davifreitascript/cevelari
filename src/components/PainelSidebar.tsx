import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

import {
  LayoutDashboard,
  GraduationCap,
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
  const [menuAberto, setMenuAberto] = useState(false)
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

  return (
    <aside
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

        <div className="flex items-center justify-between p-5 md:p-7 md:mb-4">

          <Link to="/" className="block">

            <h1 className="text-[#c5a46d] text-2xl font-serif tracking-widest">
              CELEVARI
            </h1>

            <p className="text-gray-500 uppercase tracking-[0.2em] text-[10px] mt-2">
              {admin ? 'Administração' : 'Área do formando'}
            </p>

          </Link>

          <button
            type="button"
            onClick={() => setMenuAberto(!menuAberto)}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuAberto}
            aria-controls="painel-navegacao"
            className="md:hidden text-[#c5a46d] p-2"
          >
            {menuAberto ? <X size={24} /> : <Menu size={24} />}
          </button>

        </div>

        {/* Navegação */}

        <div
          id="painel-navegacao"
          className={`
            ${menuAberto ? 'flex' : 'hidden'}
            md:flex flex-col flex-1 px-4 pb-6
          `}
        >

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
                  onClick={() => setMenuAberto(false)}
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
                onClick={() => setMenuAberto(false)}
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
                onClick={() => setMenuAberto(false)}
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
              onClick={handleLogout}
              disabled={saindo}
              className={`${classeItem} w-full text-gray-400 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50`}
            >
              <LogOut size={19} strokeWidth={1.7} aria-hidden="true" />

              {saindo ? 'Saindo...' : 'Sair da conta'}

            </button>

          </div>

          <p className="text-gray-600 text-[10px] text-center mt-5 tracking-wider">
            © {new Date().getFullYear()} CELEVARI
          </p>

        </div>

      </div>

    </aside>
  )
}
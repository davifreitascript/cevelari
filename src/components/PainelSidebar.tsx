import ThemeToggle from './ThemeToggle'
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
  KeyRound,
  Wrench,
  Mail,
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
        titulo: 'Manutenção',
        rota: '/admin/manutencao',
        icone: Wrench,
      },
      {
        titulo: 'Notificações',
        rota: '/admin/notificacoes',
        icone: Mail,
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

  const fecharMenu = () => menu.current?.close()
  const tituloArea = admin ? 'Administração' : 'Área do formando'

  const navegacao = (
    <>
      <nav aria-label="Navegação do painel" className="cv-sidebar-nav">
        <div className="cv-sidebar-group">
          <p className="cv-sidebar-label">Gerenciamento</p>
          {itens.map(({ rota, titulo, icone: Icone }) => (
            <NavLink key={rota} to={rota} end onClick={fecharMenu} className="cv-sidebar-item">
              <Icone size={19} strokeWidth={1.75} aria-hidden="true" />
              <span>{titulo}</span>
            </NavLink>
          ))}
        </div>
        <div className="cv-sidebar-group">
          <p className="cv-sidebar-label">Conta</p>
          <NavLink to={rotaSeguranca} end onClick={fecharMenu} className="cv-sidebar-item">
            <ShieldCheck size={19} strokeWidth={1.75} aria-hidden="true" />
            <span>Segurança</span>
          </NavLink>
          <Link to="/" onClick={fecharMenu} className="cv-sidebar-item">
            <Globe size={19} strokeWidth={1.75} aria-hidden="true" />
            <span>Ver site</span>
          </Link>
        </div>
      </nav>
      <div className="cv-sidebar-actions">
        <button type="button"
          onClick={() => { fecharMenu(); void handleLogout() }}
          disabled={saindo}
          className="cv-sidebar-item cv-sidebar-logout">
          <LogOut size={19} strokeWidth={1.75} aria-hidden="true" />
          <span>{saindo ? 'Saindo...' : 'Sair da conta'}</span>
        </button>
      </div>
    </>
  )

  return (
    <aside data-painel={area} className="cv-sidebar w-full md:w-64 md:shrink-0">
      <div className="cv-sidebar-shell">
        <header className="cv-sidebar-header">
          <Link to="/" className="cv-sidebar-brand">
            <span className="cv-sidebar-wordmark">CELEVARI</span>
            <span className="cv-sidebar-area">{tituloArea}</span>
          </Link>
          <ThemeToggle />
          <button type="button" onClick={() => menu.current?.showModal()}
            className="cv-sidebar-menu-button md:hidden"
            aria-label="Abrir menu do painel" aria-haspopup="dialog" aria-controls="menu-painel">
            <Menu size={21} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <div className="cv-sidebar-desktop hidden md:flex">
          {navegacao}
        </div>

        <dialog ref={menu} id="menu-painel" aria-label="Menu do painel"
          onClick={e => { if (e.target === e.currentTarget) fecharMenu() }}
          className="cv-sidebar-dialog m-auto mb-0 w-full max-w-lg max-h-[90dvh] rounded-t-2xl backdrop:bg-black/65">
          <div className="cv-sidebar-sheet">
            <div className="cv-sidebar-sheet-header">
              <strong>{tituloArea}</strong>
              <button type="button" aria-label="Fechar menu" className="grid size-11 place-items-center rounded-lg" onClick={fecharMenu}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {navegacao}
          </div>
        </dialog>
      </div>
    </aside>
  )
}

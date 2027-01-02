import { abrirPreferenciasPrivacidade } from '../lib/privacidadePreferencias'
import CelevariAIIcon from './CelevariAIIcon'
import MonogramaCelevari from './MonogramaCelevari'
import ThemeToggle from './ThemeToggle'
import CentralNotificacoes from './CentralNotificacoes'
import MenuPerfilPainel from './MenuPerfilPainel'
import { useAuth } from '../context/AuthContext'
import { nomePerfil, textoPerfil } from '../lib/perfilPainel'
import { useAvatarConta } from '../context/AvatarContaContext'
import '../styles/menu-perfil-painel.css'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  ajustarLarguraTeclado, finalizarLargura, lerPreferenciaLargura, lerPreferenciaMenu,
  limitarLarguraArraste, LARGURA_MAXIMA, LARGURA_MINIMA, LARGURA_RECOLHIDA,
  salvarPreferenciaLargura, salvarPreferenciaMenu,
} from '../lib/preferenciaMenu'

import {
  LayoutDashboard,
  UserRound,
  ShieldCheck,
  UsersRound,
  ChevronDown,
  GraduationCap,
  UserPlus,
  Images,
  Link2,
  Gift,
  Headset,
  Menu,
  X,
  KeyRound,
  Wrench,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  Globe,
  Cookie,
} from 'lucide-react'

interface PainelSidebarProps {
  area: 'admin' | 'formando' | 'moderador'
  onLogout: () => void | Promise<void>
}

export default function PainelSidebar({
  area,
  onLogout,
}: PainelSidebarProps) {
  const { session, isModerador, isAdmin } = useAuth()
  const usuario = session?.user
  const avatar = useAvatarConta()
  const metadata = usuario?.user_metadata
  const perfil = {
    area,
    nome: nomePerfil(avatar.nome, metadata, usuario?.email, area),
    email: textoPerfil(usuario?.email),
    foto: avatar.foto ?? undefined,
  }
  const menu = useRef<HTMLDialogElement>(null)
  const arraste = useRef<{ id: number; x: number; largura: number } | null>(null)
  const [previa, setPrevia] = useState<number | null>(null)
  const [larguraExpandida, setLarguraExpandida] = useState(lerPreferenciaLargura)
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)')
    const fechar = () => {
      if (desktop.matches) menu.current?.close()
      else {
        arraste.current = null
        setPrevia(null)
      }
    }
    desktop.addEventListener('change', fechar)
    return () => desktop.removeEventListener('change', fechar)
  }, [])
  const [saindo, setSaindo] = useState(false)
  const [recolhido, setRecolhido] = useState(lerPreferenciaMenu)
  const alternarMenu = () => {
    const proximo = !recolhido
    setRecolhido(proximo)
    salvarPreferenciaMenu(proximo)
  }

  const largura = previa ?? (recolhido ? LARGURA_RECOLHIDA : larguraExpandida)
  const compacto = largura < LARGURA_MINIMA

  const aplicarLargura = (valor: number) => {
    const nova = finalizarLargura(valor)
    const fechar = nova === LARGURA_RECOLHIDA
    setRecolhido(fechar)
    salvarPreferenciaMenu(fechar)
    if (!fechar) {
      setLarguraExpandida(nova)
      salvarPreferenciaLargura(nova)
    }
  }

  const iniciarArraste = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0 || arraste.current) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    const medida = e.currentTarget.closest('.cv-sidebar')?.getBoundingClientRect().width ?? largura
    arraste.current = { id: e.pointerId, x: e.clientX, largura: medida }
    setPrevia(limitarLarguraArraste(medida))
  }

  const moverArraste = (e: PointerEvent<HTMLDivElement>) => {
    const inicio = arraste.current
    if (inicio?.id !== e.pointerId) return
    setPrevia(limitarLarguraArraste(inicio.largura + e.clientX - inicio.x))
  }

  const concluirArraste = (e: PointerEvent<HTMLDivElement>) => {
    const inicio = arraste.current
    if (inicio?.id !== e.pointerId) return
    arraste.current = null
    setPrevia(null)
    if (Math.abs(e.clientX - inicio.x) >= 2) aplicarLargura(inicio.largura + e.clientX - inicio.x)
  }

  const cancelarArraste = (e: PointerEvent<HTMLDivElement>) => {
    if (arraste.current?.id !== e.pointerId) return
    arraste.current = null
    setPrevia(null)
  }

  const redimensionarTeclado = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && arraste.current) {
      const id = arraste.current.id
      arraste.current = null
      setPrevia(null)
      if (e.currentTarget.hasPointerCapture(id)) e.currentTarget.releasePointerCapture(id)
      e.preventDefault()
      return
    }
    if (arraste.current || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    aplicarLargura(ajustarLarguraTeclado(largura, e.key))
  }

  const admin = area === 'admin'
  const moderador = area === 'moderador'
  const { pathname } = useLocation()
  const idModeracao = useId()
  const rotaModeracaoAtiva = /^\/admin\/(moderacao|moderadores)\/?$/.test(pathname)
  const [preferenciaModeracao, setPreferenciaModeracao] = useState<{ caminho: string; aberta: boolean } | null>(null)
  const moderacaoAberta = preferenciaModeracao?.caminho === pathname ? preferenciaModeracao.aberta : rotaModeracaoAtiva

  const alternarModeracao = (menuCompacto: boolean) => {
    if (menuCompacto) {
      setRecolhido(false)
      salvarPreferenciaMenu(false)
    }
    setPreferenciaModeracao({ caminho: pathname, aberta: menuCompacto || !moderacaoAberta })
  }

  const itens = admin
    ? [
      {
        titulo: 'Visão geral',
        rota: '/admin',
        icone: LayoutDashboard,
      },
      {
        titulo: 'Meu perfil', rota: '/admin/perfil', icone: UserRound,
      },
      {
        titulo: 'Moderação', rota: '/admin/moderacao', icone: ShieldCheck,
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
        titulo: 'Pagamentos', rota: '/admin/pagamentos', icone: Gift,
      },
      {
        titulo: 'Comunicados por e-mail',
        rota: '/admin/notificacoes',
        icone: Mail,
      },
      { titulo: 'Celevari AI', rota: '/admin/ia', icone: CelevariAIIcon },
      {
        titulo: 'Atendimentos',
        rota: '/admin/atendimentos',
        icone: Headset,
      },
    ]
    : moderador ? [
      { titulo: 'Moderação', rota: '/moderador', icone: ShieldCheck },
      { titulo: 'Meu perfil', rota: '/moderador/perfil', icone: UserRound },
    ] : [
      {
        titulo: 'Visão geral',
        rota: '/formando/painel',
        icone: LayoutDashboard,
      },
      ...(isAdmin||isModerador ? [{titulo:'Área da equipe',rota:isAdmin?'/admin':'/moderador',icone:ShieldCheck}] : []),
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

  const rotaSeguranca = `/${area}/seguranca`
  const itensConta = [
    { titulo: 'Segurança', rota: rotaSeguranca, icone: KeyRound },
    { titulo: 'Ver site', rota: '/', icone: Globe },
  ]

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
  const tituloArea = admin ? 'Administração' : moderador ? 'Área de moderação' : 'Área do formando'

  const navegacao = (compacto = false, desktop = false) => (
    <>
      <nav aria-label="Navegação do painel" className="cv-sidebar-nav">
        <div className="cv-sidebar-group">
          {itens.map(({ rota, titulo, icone: Icone }) => admin && rota === '/admin/moderacao' ? (
            <div key={rota} className="cv-sidebar-subgroup">
              <button type="button" className="cv-sidebar-item cv-sidebar-subgroup-trigger"
                aria-label="Moderação" aria-expanded={!compacto && moderacaoAberta}
                aria-controls={idModeracao + (desktop ? '-desktop' : '-mobile')}
                data-active={rotaModeracaoAtiva && (compacto || !moderacaoAberta)}
                data-tooltip={compacto ? 'Moderação' : undefined}
                onClick={() => alternarModeracao(compacto)}>
                <ShieldCheck size={19} strokeWidth={1.75} aria-hidden="true" />
                <span>Moderação</span>
                {!compacto && <ChevronDown size={16} strokeWidth={1.75} className="cv-sidebar-subgroup-chevron" aria-hidden="true" />}
              </button>
              <div id={idModeracao + (desktop ? '-desktop' : '-mobile')} className="cv-sidebar-subgroup-panel"
                data-open={!compacto && moderacaoAberta} inert={compacto || !moderacaoAberta}>
                <div className="cv-sidebar-subgroup-clip">
                  <div className="cv-sidebar-subgroup-items">
                    <NavLink to="/admin/moderacao" end onClick={fecharMenu} className="cv-sidebar-item">
                      <ShieldCheck size={17} strokeWidth={1.75} aria-hidden="true" />
                      <span>Central de moderação</span>
                    </NavLink>
                    <NavLink to="/admin/moderadores" end onClick={fecharMenu} className="cv-sidebar-item">
                      <UsersRound size={17} strokeWidth={1.75} aria-hidden="true" />
                      <span>Moderadores</span>
                    </NavLink>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <NavLink key={rota} to={rota} end onClick={fecharMenu} className="cv-sidebar-item" aria-label={titulo} data-tooltip={compacto ? titulo : undefined}>
              <Icone size={19} strokeWidth={1.75} aria-hidden="true" />
              <span>{titulo}</span>
            </NavLink>
          ))}
        </div>
        <div className="cv-sidebar-group cv-sidebar-account-links">
          {itensConta.map(({rota,titulo,icone:Icone})=>(
            <NavLink key={rota} to={rota} end onClick={fecharMenu} className="cv-sidebar-item" aria-label={titulo} data-tooltip={compacto?titulo:undefined}>
              <Icone size={19} strokeWidth={1.75} aria-hidden="true"/><span>{titulo}</span>
            </NavLink>
          ))}
          <button type="button" onClick={()=>{fecharMenu();abrirPreferenciasPrivacidade()}} className="cv-sidebar-item" aria-label="Preferências de cookies" data-tooltip={compacto?'Preferências de cookies':undefined}><Cookie size={19} strokeWidth={1.75} aria-hidden="true"/><span>Preferências de cookies</span></button>
        </div>
      </nav>
      <div className="cv-sidebar-actions">
        {desktop && <><ThemeToggle sidebar /><CentralNotificacoes sidebar compacto={compacto} /></> }
        <MenuPerfilPainel key={usuario?.id ?? 'sem-conta'} perfil={perfil} compacto={compacto}
          saindo={saindo} fecharMenu={fecharMenu} onLogout={() => { void handleLogout() }}/>
      </div>
    </>
  )

  return (
    <aside data-painel={area} data-recolhido={compacto} data-arrastando={previa !== null}
      style={{ '--cv-sidebar-largura': `${largura}px` } as CSSProperties} className="cv-sidebar w-full md:shrink-0">
      <div className="cv-sidebar-shell">
        <header className="cv-sidebar-header md:hidden">
          <Link to="/" className="cv-sidebar-brand">
            <span className="cv-sidebar-wordmark cv-marca"><MonogramaCelevari /><span>CELEVARI</span></span>
            <span className="cv-sidebar-area">{tituloArea}</span>
          </Link>
          <ThemeToggle />
          <CentralNotificacoes />
          <button type="button" onClick={() => menu.current?.showModal()}
            className="cv-sidebar-menu-button md:hidden"
            aria-label="Abrir menu do painel" aria-haspopup="dialog" aria-controls="menu-painel">
            <Menu size={21} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        <header className="cv-sidebar-header cv-sidebar-header-desktop">
          <Link to="/" className="cv-sidebar-brand" tabIndex={compacto ? -1 : undefined} aria-hidden={compacto || undefined}>
            <span className="cv-sidebar-wordmark cv-marca"><MonogramaCelevari /><span>CELEVARI</span></span>
            <span className="cv-sidebar-area">{tituloArea}</span>
          </Link>
          <button type="button" className="cv-sidebar-collapse"
            aria-label={recolhido ? "Expandir menu lateral" : "Recolher menu lateral"}
            data-tooltip={recolhido ? "Expandir menu lateral" : "Recolher menu lateral"}
            aria-expanded={!recolhido} aria-controls="painel-navegacao-desktop" onClick={alternarMenu}>
            {recolhido ? <PanelLeftOpen size={21} strokeWidth={1.65} aria-hidden="true" /> : <PanelLeftClose size={21} strokeWidth={1.65} aria-hidden="true" />}
          </button>
        </header>
        <div id="painel-navegacao-desktop" className="cv-sidebar-desktop hidden md:flex">
          {navegacao(compacto, true)}
        </div>

        <div className="cv-sidebar-resize" role="separator" tabIndex={0}
          aria-label="Redimensionar menu lateral" aria-orientation="vertical"
          aria-controls="painel-navegacao-desktop" aria-valuemin={LARGURA_RECOLHIDA}
          aria-valuemax={LARGURA_MAXIMA} aria-valuenow={largura}
          aria-valuetext={largura === LARGURA_RECOLHIDA ? 'Menu recolhido' : `${largura} pixels`}
          data-tooltip="Arraste para ajustar o menu lateral"
          onPointerDown={iniciarArraste} onPointerMove={moverArraste} onPointerUp={concluirArraste}
          onPointerCancel={cancelarArraste} onLostPointerCapture={cancelarArraste}
          onKeyDown={redimensionarTeclado} />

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
            {navegacao()}
          </div>
        </dialog>
      </div>
    </aside>
  )
}

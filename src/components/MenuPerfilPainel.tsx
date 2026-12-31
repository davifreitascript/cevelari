import SeloVerificado from './SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ChevronsUpDown, Globe, LogOut, ShieldCheck, UserRound } from 'lucide-react'

export interface IdentidadePerfil {
  nome: string
  email: string
  foto?: string
  area: 'admin' | 'formando' | 'moderador'
}

function Avatar({ foto }: Pick<IdentidadePerfil, 'foto'>) {
  const [falhou, setFalhou] = useState(false)
  const [carregada,setCarregada]=useState(false)
  return <span className="cv-perfil-avatar" aria-hidden="true">
    {!carregada && <UserRound size={19}/>}
    {foto && !falhou && <img src={foto} alt="" width={36} height={36} referrerPolicy="no-referrer" style={{display:carregada?undefined:'none'}} onLoad={()=>setCarregada(true)} onError={()=>{setFalhou(true);setCarregada(false)}}/>}
  </span>
}

export default function MenuPerfilPainel({ perfil, compacto, saindo, fecharMenu, onLogout }: {
  perfil: IdentidadePerfil
  compacto: boolean
  saindo: boolean
  fecharMenu: () => void
  onLogout: () => void
}) {
  const selos=useSelosVerificados([],true)
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const cargo = perfil.area === 'admin' ? 'Administrador' : perfil.area === 'moderador' ? 'Moderador' : 'Formando'
  const rotaSeguranca = perfil.area === 'moderador' ? '/conta' : perfil.area === 'admin' ? '/admin/seguranca' : '/formando/seguranca'

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (e.target instanceof Node && !raiz.current?.contains(e.target)) setAberto(false)
    }
    const dialogo = raiz.current?.closest('dialog')
    const fechar = () => setAberto(false)
    const breakpoint = window.matchMedia('(min-width: 48rem)')
    document.addEventListener('pointerdown', fora)
    dialogo?.addEventListener('close', fechar)
    breakpoint.addEventListener('change', fechar)
    return () => {
      document.removeEventListener('pointerdown', fora)
      dialogo?.removeEventListener('close', fechar)
      breakpoint.removeEventListener('change', fechar)
    }
  }, [aberto])

  const navegar = () => { setAberto(false); fecharMenu() }

  return (
    <div ref={raiz} className="cv-perfil-menu" data-compacto={compacto} onBlur={e => {
      if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAberto(false)
    }} onKeyDown={e => {
      if (e.key === 'Escape' && aberto) {
        e.preventDefault(); e.stopPropagation(); setAberto(false); gatilho.current?.focus()
      }
    }}>
      <button type="button" ref={gatilho} className="cv-perfil-trigger"
        aria-label={`Menu de perfil: ${perfil.nome}`} aria-expanded={aberto} aria-controls={id}
        data-tooltip={compacto ? 'Menu de perfil' : undefined} onClick={() => setAberto(v => !v)}>
        <Avatar key={perfil.foto ?? 'sem-foto'} foto={perfil.foto}/>
        <span className="cv-perfil-resumo">
          <strong>{perfil.nome}<SeloVerificado nivel={selos.proprio}/></strong><small>{cargo}</small>
        </span>
        <ChevronsUpDown className="cv-perfil-chevron" size={16} aria-hidden="true"/>
      </button>
      <div id={id} className="cv-perfil-popover" hidden={!aberto}>
        <div className="cv-perfil-identidade">
          <strong>{perfil.nome}<SeloVerificado nivel={selos.proprio}/></strong>
          {perfil.email && <small>{perfil.email}</small>}
        </div>
        <nav aria-label="Opções da conta" className="cv-perfil-opcoes">
          <NavLink end to={rotaSeguranca} onClick={navegar} className="cv-perfil-opcao">
            <ShieldCheck size={17} aria-hidden="true"/> {perfil.area === 'moderador' ? 'Minha conta' : 'Segurança'}
          </NavLink>
          <Link to="/" onClick={navegar} className="cv-perfil-opcao">
            <Globe size={17} aria-hidden="true"/> Ver site
          </Link>
          <button type="button" className="cv-perfil-opcao cv-perfil-sair" disabled={saindo} onClick={() => { navegar(); onLogout() }}>
            <LogOut size={17} aria-hidden="true"/> {saindo ? 'Saindo...' : 'Sair da conta'}
          </button>
        </nav>
      </div>
    </div>
  )
}

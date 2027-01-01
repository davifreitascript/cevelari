import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LayoutDashboard, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import AvatarContaHeader from './AvatarContaHeader'

export default function MenuContaHeader({ rotaPainel }: { rotaPainel: string }) {
  const { signOut } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const id = useId()
  const raiz = useRef<HTMLDivElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const emLogout = useRef(false)
  const [aberto, setAberto] = useState(false)
  const [saindo, setSaindo] = useState(false)

  useEffect(() => {
    if (!aberto) return
    function fora(e: PointerEvent) {
      if (e.target instanceof Node && !raiz.current?.contains(e.target)) setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  async function sair() {
    if (emLogout.current) return
    emLogout.current = true
    setSaindo(true)
    try {
      await signOut()
      setAberto(false)
      navigate('/login', { replace: true })
    } catch {
      toast('erro', 'Não foi possível encerrar a sessão. Tente novamente.')
      emLogout.current = false
      setSaindo(false)
    }
  }

  return <div ref={raiz} className="cv-header-perfil" onBlur={e => {
    if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) setAberto(false)
  }} onKeyDown={e => {
    if (e.key === 'Escape' && aberto) {
      e.preventDefault()
      e.stopPropagation()
      setAberto(false)
      gatilho.current?.focus()
    }
  }}>
    <button type="button" ref={gatilho} className="cv-header-conta" aria-label="Menu da conta"
      aria-expanded={aberto} aria-controls={id} data-tooltip={aberto ? undefined : 'Menu da conta'}
      onClick={() => setAberto(v => !v)}>
      <AvatarContaHeader />
    </button>
    <div className="cv-header-perfil-popover" id={id} hidden={!aberto}>
      <Link to={rotaPainel} className="cv-header-perfil-opcao" onClick={() => setAberto(false)}>
        <LayoutDashboard size={18} aria-hidden="true" /> Acessar painel
      </Link>
      <button type="button" className="cv-header-perfil-opcao cv-header-perfil-sair" disabled={saindo} onClick={sair}>
        <LogOut size={18} aria-hidden="true" /> {saindo ? 'Saindo…' : 'Sair'}
      </button>
    </div>
  </div>
}

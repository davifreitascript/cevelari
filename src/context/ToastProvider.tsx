import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react'
import { useAuth } from './AuthContext'
import { ToastContext } from './ToastContext'
import { adicionarToast, duracaoToast, type Toast, type TipoToast } from '../lib/notificacoesFlutuantes'
import '../styles/toasts.css'

const icones = { sucesso: CheckCircle2, erro: AlertCircle, aviso: AlertTriangle, info: Info }
const rotulos = { sucesso: 'Sucesso', erro: 'Erro', aviso: 'Atenção', info: 'Informação' }

function CartaoToast({ toast, fechar }: { toast: Toast; fechar: (id: number) => void }) {
  const [mouse, setMouse] = useState(false)
  const [foco, setFoco] = useState(false)
  const Icone = icones[toast.tipo]
  useEffect(() => {
    if (mouse || foco) return
    const timer = window.setTimeout(() => fechar(toast.id), duracaoToast[toast.tipo])
    return () => window.clearTimeout(timer)
  }, [toast, fechar, mouse, foco])

  return <div className="cv-toast" data-tipo={toast.tipo}
    onPointerEnter={e => { if (e.pointerType === 'mouse') setMouse(true) }}
    onPointerLeave={() => setMouse(false)}
    onFocus={() => setFoco(true)}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFoco(false) }}>
    <Icone className="cv-toast-icon" size={21} aria-hidden="true" />
    <div className="cv-toast-text">
      <strong>{rotulos[toast.tipo]}</strong>
      <p>{toast.mensagem}</p>
    </div>
    <button type="button" className="cv-toast-close" aria-label="Dispensar notificação" onClick={() => fechar(toast.id)}>
      <X size={18} aria-hidden="true" />
    </button>
  </div>
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { key, pathname } = useLocation()
  const { session } = useAuth()
  const usuario = session?.user.id
  // Uma identidade e uma visita à página têm escopos próprios: respostas tardias
  // de uma conta ou rota anterior não podem surgir em outra.
  const escopo = useMemo(() => ({ key, pathname, usuario }), [key, pathname, usuario])
  const vigente = useRef<typeof escopo | null>(null)
  useLayoutEffect(() => {
    vigente.current = escopo
    return () => { vigente.current = null }
  }, [escopo])
  const contador = useRef(0)
  const [estado, setEstado] = useState<{ escopo: typeof escopo; lista: Toast[] }>({ escopo, lista: [] })
  const lista = estado.escopo === escopo ? estado.lista : []
  const notificar = useCallback((tipo: TipoToast, mensagem: string) => {
    if (vigente.current !== escopo || !mensagem.trim()) return
    const novo = { id: ++contador.current, tipo, mensagem }
    setEstado(anterior => ({ escopo, lista: adicionarToast(anterior.escopo === escopo ? anterior.lista : [], novo) }))
  }, [escopo])
  const fechar = useCallback((id: number) => {
    setEstado(anterior => ({ ...anterior, lista: anterior.lista.filter(t => t.id !== id) }))
  }, [])
  // O diálogo nativo ocupa a top layer. Renderizar avisos dentro dele garante
  // visibilidade, foco e leitura por tecnologias assistivas durante a edição.
  const [destinoToast,setDestinoToast]=useState<HTMLElement|null>(null)
  useLayoutEffect(()=>{
    const atualizar=()=>setDestinoToast(document.querySelector<HTMLElement>('dialog[data-cv-toast-host][open]'))
    atualizar()
    const observer=new MutationObserver(atualizar)
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})
    return ()=>observer.disconnect()
  },[])
  const ultimo = lista.at(-1)
  return <ToastContext.Provider value={notificar}>
    {children}
    {createPortal(<div className="cv-toast-viewport" aria-label="Avisos temporários">
      <div className="sr-only" role="status" aria-atomic="true">{ultimo && ultimo.tipo !== 'erro' && <span key={ultimo.id}>{rotulos[ultimo.tipo]}: {ultimo.mensagem}</span>}</div>
      <div className="sr-only" role="alert" aria-atomic="true">{ultimo?.tipo === 'erro' && <span key={ultimo.id}>Erro: {ultimo.mensagem}</span>}</div>
      {lista.map(toast => <CartaoToast key={toast.id} toast={toast} fechar={fechar} />)}
    </div>, destinoToast?.isConnected ? destinoToast : document.body)}
  </ToastContext.Provider>
}

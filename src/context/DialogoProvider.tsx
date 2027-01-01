import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react'
import { useAuth } from './AuthContext'
import { identificarSessao } from '../lib/supabase'
import { DialogoContext, type OpcoesDialogo } from './DialogoContext'
import '../styles/dialogo-padrao.css'

type Escopo = { visita: string; sessao: string | null; usuario: string | null }
type Pedido = { id: number; escopo: Escopo; opcoes: OpcoesDialogo; resolver: (resultado: boolean) => void }

function DialogoPadrao({ pedido, concluir }: { pedido: Pedido; concluir: (id: number, resultado: boolean) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const focoInicial = useRef<HTMLButtonElement>(null)
  const tituloId = useId()
  const mensagemId = useId()
  const { titulo, mensagem, acao, tom = 'neutro', informativo = false } = pedido.opcoes
  const Icone = tom === 'perigo' ? ShieldAlert : tom === 'aviso' ? AlertTriangle : Info

  useLayoutEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    try {
      if (!elemento.open) elemento.showModal()
      focoInicial.current?.focus()
    } catch {
      concluir(pedido.id, false)
    }
    return () => { if (elemento.open) elemento.close() }
  }, [pedido.id, concluir])

  function finalizar(resultado: boolean) {
    if (!dialogo.current?.open) return
    dialogo.current.close()
    concluir(pedido.id, resultado)
  }

  return createPortal(
    <dialog ref={dialogo} className="cv-dialogo-padrao" data-tom={tom}
      role={informativo ? 'dialog' : 'alertdialog'} aria-modal="true"
      aria-labelledby={tituloId} aria-describedby={mensagemId}
      onCancel={e => { e.preventDefault(); finalizar(false) }}
      onClose={() => { if (!dialogo.current?.open) concluir(pedido.id, false) }}>
      <div className="cv-dialogo-padrao-corpo">
        <span className="cv-dialogo-padrao-icone"><Icone size={23} aria-hidden="true" /></span>
        <h2 id={tituloId}>{titulo}</h2>
        <p id={mensagemId}>{mensagem}</p>
      </div>
      <div className="cv-dialogo-padrao-acoes">
        {!informativo && <button ref={focoInicial} type="button" className="cv-dialogo-padrao-cancelar" onClick={() => finalizar(false)}>Cancelar</button>}
        <button ref={informativo ? focoInicial : undefined} type="button" className="cv-dialogo-padrao-confirmar" onClick={() => finalizar(true)}>
          {acao ?? (informativo ? 'Entendi' : 'Confirmar')}
        </button>
      </div>
    </dialog>, document.body)
}

export function DialogoProvider({ children }: { children: ReactNode }) {
  const { key } = useLocation()
  const { session } = useAuth()
  const sessaoId = identificarSessao(session)
  const usuario = session?.user.id ?? null
  const escopo = useMemo(() => ({ visita: key, sessao: sessaoId, usuario }), [key, sessaoId, usuario])
  const vigente = useRef<Escopo | null>(null)
  const pendente = useRef<Pedido | null>(null)
  const contador = useRef(0)
  const [pedido, setPedido] = useState<Pedido | null>(null)

  useLayoutEffect(() => {
    vigente.current = escopo
    return () => {
      vigente.current = null
      // Nunca executar uma decisão depois da troca de rota ou sessão.
      const anterior = pendente.current
      if (anterior?.escopo === escopo) {
        pendente.current = null
        anterior.resolver(false)
      }
    }
  }, [escopo])

  const solicitar = useCallback((opcoes: OpcoesDialogo) => {
    // Uma confirmação por vez: cliques repetidos não enfileiram operações.
    if (vigente.current !== escopo || pendente.current) return Promise.resolve(false)
    return new Promise<boolean>(resolver => {
      const novo = { id: ++contador.current, escopo, opcoes: { ...opcoes }, resolver }
      pendente.current = novo
      setPedido(novo)
    })
  }, [escopo])

  const concluir = useCallback((id: number, resultado: boolean) => {
    const atual = pendente.current
    if (!atual || atual.id !== id) return
    pendente.current = null
    setPedido(null)
    atual.resolver(resultado && vigente.current === atual.escopo)
  }, [])

  return <DialogoContext.Provider value={solicitar}>
    {children}
    {pedido?.escopo === escopo && <DialogoPadrao key={pedido.id} pedido={pedido} concluir={concluir} />}
  </DialogoContext.Provider>
}

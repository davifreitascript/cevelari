import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import ImagemProtegida from './ImagemProtegida'

export default function VisualizadorMidiaPerfil({ src, titulo, fechar }: {
  src: string
  titulo: string
  fechar: () => void
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const botaoFechar = useRef<HTMLButtonElement>(null)
  const iniciouFora = useRef(false)
  const [carregada, setCarregada] = useState(false)
  const [falha, setFalha] = useState(false)
  const indisponivel = useCallback(() => setFalha(true), [])

  useLayoutEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    if (!elemento.open) elemento.showModal()
    botaoFechar.current?.focus({ preventScroll: true })
  }, [])

  function encerrar() {
    // Fecha explicitamente para devolver o foco ao botão que abriu a imagem.
    dialogo.current?.close()
    fechar()
  }

  return createPortal(<dialog ref={dialogo} className="cf-midia-dialog" aria-label={titulo}
    onCancel={e => { e.preventDefault(); encerrar() }}
    onPointerDown={e => { iniciouFora.current = e.target === e.currentTarget }}
    onClick={e => { if (iniciouFora.current && e.target === e.currentTarget) encerrar(); iniciouFora.current = false }}>
    <button ref={botaoFechar} type="button" className="cf-midia-fechar" aria-label="Fechar imagem" onClick={encerrar}>
      <X size={24} strokeWidth={1.8} aria-hidden="true" />
    </button>
    {falha ? <p role="alert" className="cf-midia-status">Não foi possível carregar a imagem.</p> : <>
      {!carregada && <p role="status" className="cf-midia-status">Carregando imagem…</p>}
      <ImagemProtegida src={src} fetchPriority="high" alt={titulo} className="cf-midia-imagem" data-carregada={carregada}
        onLoad={() => setCarregada(true)} onError={indisponivel} onUnavailable={indisponivel} />
    </>}
  </dialog>, document.body)
}

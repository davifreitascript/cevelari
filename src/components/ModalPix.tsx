import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  subtitulo?: string
  onFechar: () => void
  children: ReactNode
}

export default function ModalPix({ titulo, subtitulo, onFechar, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const fechar = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    const elemento = dialog.current
    if (!elemento) return
    elemento.showModal()
    fechar.current?.focus({ preventScroll: true })
    return () => {
      if (elemento.open) elemento.close()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="cv-pix-dialog-title"
      className="cv-pix-dialog"
      onCancel={event => {
        event.preventDefault()
        onFechar()
      }}
    >
      <header className="cv-pix-dialog-header">
        <div className="min-w-0">
          <h2 id="cv-pix-dialog-title">{titulo}</h2>
          {subtitulo && <p>{subtitulo}</p>}
        </div>
        <button type="button" ref={fechar} className="cv-pix-close" onClick={onFechar}
          aria-label="Fechar janela do Pix" data-tooltip="Fechar">
          <X size={21} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </header>
      <div className="cv-pix-dialog-body">{children}</div>
    </dialog>
  )
}

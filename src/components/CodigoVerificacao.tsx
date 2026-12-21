import { useEffect, useRef, useState, type ClipboardEvent } from 'react'
import { CheckCircle2, ClipboardPaste } from 'lucide-react'
import { codigoCompletoColado } from '../lib/codigoVerificacao'
import './CodigoVerificacao.css'

export type EstadoCodigo = 'normal' | 'validando' | 'sucesso' | 'erro'

export const DURACAO_SUCESSO_CODIGO = 900

interface Props {
  id: string
  valor: string
  onChange: (valor: string) => void
  estado?: EstadoCodigo
  disabled?: boolean
}

export default function CodigoVerificacao({
  id,
  valor,
  onChange,
  estado = 'normal',
  disabled = false,
}: Props) {
  const campoRef = useRef<HTMLInputElement>(null)
  const tentativaColagem = useRef(0)
  const [mensagemColagem, setMensagemColagem] = useState('')
  const [focado, setFocado] = useState(false)
  const [cursor, setCursor] = useState(0)
  const bloqueado =
    disabled || estado === 'validando' || estado === 'sucesso'

  useEffect(() => () => { tentativaColagem.current++ }, [bloqueado])

  function atualizar(texto: string) {
    tentativaColagem.current++
    setMensagemColagem('')
    const digitos = texto.replace(/\D/g, '').slice(0, 6)
    onChange(digitos)
    setCursor(digitos.length)
  }

  function inserirColagem(texto: string) {
    const codigo = codigoCompletoColado(texto)
    if (codigo === null) {
      setMensagemColagem('Copie o código completo de seis dígitos do autenticador.')
      return
    }

    atualizar(codigo)
  }

  function colar(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    if (bloqueado) return
    tentativaColagem.current++
    inserirColagem(event.clipboardData.getData('text/plain'))
  }

  async function colarCodigo() {
    if (bloqueado) return
    const tentativa = ++tentativaColagem.current
    setMensagemColagem('')
    // Foco e seleção também permitem colar pelo teclado ou menu nativo.
    campoRef.current?.focus()
    campoRef.current?.select()

    try {
      const texto = await navigator.clipboard.readText()
      if (tentativa !== tentativaColagem.current) return
      inserirColagem(texto)
    } catch {
      if (tentativa !== tentativaColagem.current) return
      setMensagemColagem('Use Ctrl+V, ⌘+V ou toque e segure o campo para colar.')
    }
  }

  return (
    <div className="celevari-codigo" data-estado={estado}>
      <div className="celevari-codigo-campo">
        <input
          ref={campoRef}
          id={id}
          name="codigo"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Código de autenticação de seis dígitos"
          aria-describedby={`${id}-status`}
          aria-invalid={estado === 'erro'}
          value={valor}
          disabled={bloqueado}
          onChange={event => atualizar(event.target.value)}
          onPaste={colar}
          onFocus={event => {
            setFocado(true)
            setCursor(event.currentTarget.selectionStart ?? valor.length)
          }}
          onBlur={() => setFocado(false)}
          onSelect={event =>
            setCursor(event.currentTarget.selectionStart ?? valor.length)
          }
          className="celevari-codigo-input"
        />

        <div className="celevari-codigo-digitos" aria-hidden="true">
          {Array.from({ length: 6 }, (_, indice) => (
            <span
              key={indice}
              className="celevari-codigo-digito"
              data-ativo={
                focado && !bloqueado && indice === Math.min(cursor, 5)
              }
              data-preenchido={Boolean(valor[indice])}
              style={{ animationDelay: `${indice * 55}ms` }}
            >
              {valor[indice] || '–'}
            </span>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={bloqueado}
        className="celevari-codigo-colar"
        onClick={colarCodigo}
      >
        <ClipboardPaste size={16} aria-hidden="true" />
        Colar código
      </button>

      <div id={`${id}-status`} className="celevari-codigo-status" role="status" aria-live="polite">
        {!bloqueado && mensagemColagem && <span>{mensagemColagem}</span>}
        {estado === 'sucesso' && (
          <span className="celevari-codigo-confirmado">
            <CheckCircle2 size={17} aria-hidden="true" />
            Código confirmado
          </span>
        )}
      </div>
    </div>
  )
}

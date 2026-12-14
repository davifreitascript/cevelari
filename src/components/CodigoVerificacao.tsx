import { useState, type ClipboardEvent } from 'react'
import { CheckCircle2 } from 'lucide-react'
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
  const [focado, setFocado] = useState(false)
  const [cursor, setCursor] = useState(0)
  const bloqueado =
    disabled || estado === 'validando' || estado === 'sucesso'

  function atualizar(texto: string) {
    const digitos = texto.replace(/\D/g, '').slice(0, 6)
    onChange(digitos)
    setCursor(digitos.length)
  }

  function colar(event: ClipboardEvent<HTMLInputElement>) {
    const texto = event.clipboardData.getData('text')
    const digitos = texto.replace(/\D/g, '')

    // Um código completo substitui o anterior, mesmo se houver espaços.
    if (digitos.length === 6) {
      event.preventDefault()
      atualizar(digitos)
    }
  }

  return (
    <div className="celevari-codigo" data-estado={estado}>
      <div className="celevari-codigo-campo">
        <input
          id={id}
          name="codigo"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Código de autenticação de seis dígitos"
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

      <div className="celevari-codigo-status" role="status" aria-live="polite">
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

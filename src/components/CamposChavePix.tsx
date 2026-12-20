import './CadastroFields.css'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircle, Check, KeyRound } from 'lucide-react'
import { formatarChavePix, normalizarChavePix, sugestoesChavePix, tiposChavePix, validarChavePix, type TipoChavePix } from '../lib/chavePix'

interface Props {
  tipo: TipoChavePix
  chave: string
  onTipo: (tipo: TipoChavePix) => void
  onChave: (chave: string) => void
  disabled?: boolean
  claro?: boolean
}

export default function CamposChavePix({ tipo, chave, onTipo, onChave, disabled, claro }: Props) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const cursor = useRef<number | null>(null)
  const [tocou, setTocou] = useState(false)
  const preenchida = chave.trim() !== ''
  const valida = preenchida && validarChavePix(tipo, normalizarChavePix(tipo, chave))
  const invalida = tocou && preenchida && !valida

  useLayoutEffect(() => {
    if (cursor.current !== null) {
      inputRef.current?.setSelectionRange(cursor.current, cursor.current)
      cursor.current = null
    }
  }, [chave])

  function alterar(valor: string, posicao: number) {
    const formatado = formatarChavePix(tipo, valor)
    let destino = posicao
    if (formatado !== valor && tipo !== 'email') {
      const significativo = tipo === 'aleatoria' ? /[a-f0-9]/i : /\d/
      const quantidade = [...valor.slice(0, posicao)].filter(c => significativo.test(c)).length
      if (posicao >= valor.length) destino = formatado.length
      else {
        let contagem = 0
        destino = 0
        while (destino < formatado.length && contagem < quantidade) {
          if (significativo.test(formatado[destino])) contagem++
          destino++
        }
      }
    }
    if (formatado === chave) {
      if (inputRef.current) {
        inputRef.current.value = formatado
        inputRef.current.setSelectionRange(destino, destino)
      }
    } else {
      cursor.current = destino
      onChave(formatado)
    }
  }

  return (
    <div className={'cv-pix-fields' + (claro ? ' cv-pix-fields-light' : '')}>
      <fieldset disabled={disabled} className="cv-pix-types">
        <legend className="cv-pix-label">Tipo de chave Pix</legend>
        <div className="cv-pix-options">
          {(Object.entries(tiposChavePix) as [TipoChavePix, string][]).map(([valor, label]) => (
            <label key={valor} className="cv-pix-option">
              <input type="radio" name={id + '-tipo'} value={valor} checked={tipo === valor}
                onChange={() => { cursor.current = null; setTocou(false); onTipo(valor) }} />
              <span>{label}</span>
              {tipo === valor && <Check size={14} aria-hidden="true" />}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="cv-pix-key">
        <label className="cv-pix-label" htmlFor={id + '-key'}>Chave Pix</label>
        <div className="cv-pix-input-wrap" data-invalid={invalida || undefined}>
          <KeyRound size={18} aria-hidden="true" />
          <input ref={inputRef} id={id + '-key'} required disabled={disabled} type="text" autoComplete="off"
            autoCapitalize="none" spellCheck={false}
            inputMode={tipo === 'cpf' || tipo === 'cnpj' ? 'numeric' : tipo === 'telefone' ? 'tel' : tipo === 'email' ? 'email' : 'text'}
            value={chave} placeholder={sugestoesChavePix[tipo]}
            onChange={e => alterar(e.target.value, e.target.selectionStart ?? e.target.value.length)}
            onBlur={() => setTocou(true)}
            aria-invalid={invalida || undefined} aria-describedby={id + '-hint'}
          />
          {valida && <Check size={18} className="cv-pix-valid" aria-hidden="true" />}
          {invalida && <AlertCircle size={18} className="cv-pix-invalid" aria-hidden="true" />}
        </div>
        <p id={id + '-hint'} className={invalida ? 'cv-pix-invalid' : 'cv-pix-hint'} aria-live="polite">
          {invalida ? 'Confira o formato da chave informada.' : valida ? 'Formato válido. Confira se a chave é realmente sua.' : tipo === 'aleatoria' ? 'Cole a chave aleatória gerada no banco. É a opção recomendada para privacidade.' : tipo === 'telefone' ? 'Informe o DDD e o número brasileiro.' : tipo === 'email' ? 'Informe o e-mail registrado como chave Pix.' : 'A pontuação é inserida automaticamente.'}
        </p>
      </div>
    </div>
  )
}

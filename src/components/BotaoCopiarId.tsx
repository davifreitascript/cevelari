import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useToast } from '../context/ToastContext'

const duracaoConfirmacao = 2000

export default function BotaoCopiarId({ id, nome }: { id: string; nome: string }) {
  const notificar = useToast()
  const [copiado, setCopiado] = useState(false)
  const pendente = useRef(false)
  const ativo = useRef(false)
  const temporizador = useRef<number | undefined>(undefined)

  useEffect(() => {
    ativo.current = true
    return () => {
      ativo.current = false
      window.clearTimeout(temporizador.current)
    }
  }, [])

  async function copiarIdentificador() {
    if (pendente.current) return
    pendente.current = true
    try {
      await navigator.clipboard.writeText(id)
      if (!ativo.current) return
      window.clearTimeout(temporizador.current)
      setCopiado(true)
      temporizador.current = window.setTimeout(() => setCopiado(false), duracaoConfirmacao)
    } catch {
      if (!ativo.current) return
      window.clearTimeout(temporizador.current)
      setCopiado(false)
      notificar('erro', 'Não foi possível copiar. Selecione o ID para copiá-lo manualmente.')
    } finally {
      pendente.current = false
    }
  }

  return <>
    <button type="button" className="cv-af-action cv-af-copy" data-copied={copiado}
      data-tooltip={copiado ? 'ID copiado!' : 'Copiar ID'} aria-label={'Copiar ID de ' + nome}
      onClick={copiarIdentificador}>
      <span className="cv-af-copy-icons" aria-hidden="true">
        <Copy className="cv-af-copy-normal" size={17} strokeWidth={1.8} />
        <Check className="cv-af-copy-confirmado" size={19} strokeWidth={2.2} />
      </span>
    </button>
    <span className="sr-only" role="status">{copiado ? 'ID de ' + nome + ' copiado.' : ''}</span>
  </>
}

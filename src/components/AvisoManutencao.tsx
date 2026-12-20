import { useEffect, useState } from 'react'
import { Wrench } from 'lucide-react'
import { segundosRestantes, formatarContagem } from '../lib/manutencao'
import { consultarManutencao } from '../lib/consultarManutencao'
import type { ConsultaManutencao } from '../lib/consultarManutencao'
import type { AvisoManutencao as Aviso } from '../lib/manutencao'
import './Manutencao.css'

export function BannerManutencao({ aviso, ajusteRelogio }: { aviso: Aviso; ajusteRelogio: number }) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [])

  const restante = segundosRestantes(aviso.previsao_fim, agora + ajusteRelogio)

  return (
    <aside className="cv-maintenance-banner" aria-label="Aviso de manutenção">
      <div className="cv-maintenance-inner">
        <Wrench size={18} strokeWidth={1.8} aria-hidden="true" className="cv-maintenance-icon" />
        <div className="cv-maintenance-copy" role="status">
          <strong>Manutenção em andamento</strong>
          <span>{aviso.mensagem}</span>
        </div>
        <div className="cv-maintenance-countdown">
          {restante > 0 ? <>
            <span>Previsão de término</span>
            <time dateTime={aviso.previsao_fim ?? undefined} role="timer" aria-live="off"
              aria-label={`Previsão de término: ${new Date(aviso.previsao_fim!).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`}>
              {formatarContagem(restante)}
            </time>
          </> : <strong role="status">Prazo estimado atingido. Aguarde nova atualização.</strong>}
        </div>
      </div>
    </aside>
  )
}

export default function AvisoManutencao() {
  const [consulta, setConsulta] = useState<ConsultaManutencao | null>(null)

  useEffect(() => {
    let montado = true
    let consultando = false
    async function atualizar() {
      if (consultando || document.hidden) return
      consultando = true
      try {
        const resultado = await consultarManutencao()
        if (montado) setConsulta(resultado)
      } catch {
        // Não ocultar um aviso ativo em caso de falha temporária de rede.
      } finally {
        consultando = false
      }
    }
    void atualizar()
    const intervalo = window.setInterval(atualizar, 15000)
    document.addEventListener('visibilitychange', atualizar)
    window.addEventListener('focus', atualizar)
    return () => {
      montado = false
      window.clearInterval(intervalo)
      document.removeEventListener('visibilitychange', atualizar)
      window.removeEventListener('focus', atualizar)
    }
  }, [])

  return consulta?.aviso.ativo
    ? <BannerManutencao aviso={consulta.aviso} ajusteRelogio={consulta.ajusteRelogio} />
    : null
}

import { useEffect, useState } from 'react'
import { Wrench } from 'lucide-react'
import { formatarPrevisaoFim } from '../lib/manutencao'
import { useCentralNotificacoes } from '../context/CentralNotificacoesContext'
import type { AvisoManutencao as Aviso } from '../lib/manutencao'
import './Manutencao.css'

export function BannerManutencao({ aviso, ajusteRelogio }: { aviso: Aviso; ajusteRelogio: number }) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [])

  const horario = formatarPrevisaoFim(aviso.previsao_fim, agora + ajusteRelogio)

  return (
    <aside className="cv-maintenance-banner" aria-label="Aviso de manutenção">
      <div className="cv-maintenance-inner">
        <Wrench size={18} strokeWidth={1.8} aria-hidden="true" className="cv-maintenance-icon" />
        <div className="cv-maintenance-copy" role="status">
          <strong>Manutenção em andamento</strong>
          <span>{aviso.mensagem}</span>
        </div>
        <div className="cv-maintenance-deadline">
          {horario ? <>
            <span>Previsão de término (Brasília)</span>
            <time dateTime={aviso.previsao_fim ?? undefined}>
              {horario}
            </time>
          </> : <strong role="status">Prazo estimado atingido. Aguarde nova atualização.</strong>}
        </div>
      </div>
    </aside>
  )
}

export default function AvisoManutencao() {
  const { manutencao: consulta } = useCentralNotificacoes()
  return consulta?.aviso.ativo
    ? <BannerManutencao aviso={consulta.aviso} ajusteRelogio={consulta.ajusteRelogio} />
    : null
}

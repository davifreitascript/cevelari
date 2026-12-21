import { useEffect, useState } from 'react'

const formato = new Intl.NumberFormat('pt-BR')

type Props = { valor: number; animar: boolean }

// Só contagens inteiras. O valor acessível é sempre o definitivo.
export default function NumeroPainel({ valor, animar }: Props) {
  const [inicial] = useState(() => ({ valor, animar }))
  const [exibido, setExibido] = useState(() =>
    animar && typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches ? 0 : valor,
  )

  useEffect(() => {
    if (!inicial.animar || inicial.valor === 0) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const tempo = getComputedStyle(document.documentElement)
      .getPropertyValue('--celevari-motion-count').trim()
    const duracao = parseFloat(tempo) * (tempo.endsWith('ms') ? 1 : 1000)
    const inicio = performance.now()
    let quadro: number
    function atualizar(agora: number) {
      const t = media.matches || !(duracao > 0)
        ? 1 : Math.min(1, Math.max(0, (agora - inicio) / duracao))
      setExibido(Math.round(inicial.valor * (1 - (1 - t) ** 3)))
      if (t < 1) quadro = requestAnimationFrame(atualizar)
    }
    quadro = requestAnimationFrame(atualizar)
    return () => cancelAnimationFrame(quadro)
  }, [inicial])

  const final = formato.format(valor)
  if (!animar || inicial.valor !== valor || exibido === valor) return final
  return (
    <span className="cv-contagem">
      <span className="sr-only">{final}</span>
      <span aria-hidden="true">{formato.format(exibido)}</span>
    </span>
  )
}

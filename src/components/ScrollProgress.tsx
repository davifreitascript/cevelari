
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

export default function ScrollProgress() {
  const { pathname } = useLocation()
  const [progresso, setProgresso] = useState(0)

  useEffect(() => {
    let frame = 0

    function atualizar() {
      const altura =
        document.documentElement.scrollHeight - window.innerHeight

      const percentual =
        altura > 0 ? (window.scrollY / altura) * 100 : 0

      setProgresso(Math.min(100, Math.max(0, percentual)))
    }

    function agendarAtualizacao() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(atualizar)
    }

    atualizar()

    window.addEventListener('scroll', agendarAtualizacao, {
      passive: true,
    })

    window.addEventListener('resize', agendarAtualizacao)

    const observer = new ResizeObserver(agendarAtualizacao)
    observer.observe(document.body)

    return () => {
      window.removeEventListener('scroll', agendarAtualizacao)
      window.removeEventListener('resize', agendarAtualizacao)
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [pathname])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px]"
    >
      <div
        className="h-full origin-left bg-[#c6a66a]"
        style={{
          transform: `scaleX(${progresso / 100})`,
        }}
      />
    </div>
  )
}
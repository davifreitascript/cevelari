
import { useEffect, useState, useRef } from 'react'
import { ArrowUp } from 'lucide-react'

export default function ScrollToTop() {
  const [visivel, setVisivel] = useState(false)
  const botaoRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    function verificarRolagem() {
      const deveExibir = window.scrollY > 400

      if (!deveExibir && document.activeElement === botaoRef.current) {
        botaoRef.current?.blur()
      }

      setVisivel(deveExibir)
    }

    verificarRolagem()

    window.addEventListener('scroll', verificarRolagem, {
      passive: true,
    })

    return () => {
      window.removeEventListener('scroll', verificarRolagem)
    }
  }, [])

  function voltarAoTopo() {
    const movimentoReduzido = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    window.scrollTo({
      top: 0,
      behavior: movimentoReduzido ? 'instant' : 'smooth',
    })
  }

  return (
    <button
      ref={botaoRef}
      type="button"
      onClick={voltarAoTopo}
      aria-label="Voltar ao topo"
      data-tooltip="Voltar ao topo"
      aria-hidden={!visivel}
      disabled={!visivel}
      tabIndex={visivel ? 0 : -1}
      className={`
        cv-scroll-to-top fixed bottom-6 right-6 z-40
        flex h-12 w-12 items-center justify-center
        rounded-full border border-[#c6a66a]/50
        bg-[#171614] text-[#c6a66a]
        shadow-lg cursor-pointer
        transition-[opacity,transform,background-color,border-color,color] duration-300
        hover:border-[#c6a66a]
        hover:bg-[#c6a66a] hover:text-[#171614]
        focus-visible:outline-2
        focus-visible:outline-offset-4
        focus-visible:outline-[#a1844f]
        motion-reduce:transition-none
        sm:bottom-8 sm:right-8 sm:h-14 sm:w-14
        ${
          visivel
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-4 opacity-0'
        }
      `}
    >
      <ArrowUp size={22} strokeWidth={1.8} aria-hidden="true" />
    </button>
  )
}

import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

interface ScrollRevealProps {
  children: ReactNode
  className?: string
  delay?: number
}

export default function ScrollReveal({
  children,
  className = '',
  delay = 0,
}: ScrollRevealProps) {
  const elementoRef = useRef<HTMLDivElement>(null)
  const [visivel, setVisivel] = useState(false)

  useEffect(() => {
    const elemento = elementoRef.current

    if (!elemento) return

    const movimentoReduzido = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    )

    if (
      movimentoReduzido.matches ||
      !('IntersectionObserver' in window)
    ) {
      setVisivel(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisivel(true)
          observer.disconnect()
        }
      },
      {
        threshold: 0.1,
      },
    )

    observer.observe(elemento)

    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={elementoRef}
      onFocusCapture={() => setVisivel(true)}
      style={{
        transitionDelay: visivel ? `${delay}ms` : '0ms',
        transitionTimingFunction:
          'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`
        transition-[opacity,transform] duration-[800ms]
        motion-reduce:transition-none
        motion-reduce:translate-y-0
        motion-reduce:opacity-100
        ${
          visivel
            ? 'translate-y-0 opacity-100'
            : 'translate-y-6 opacity-0'
        }
        ${className}
      `}
    >
      {children}
    </div>
  )
}
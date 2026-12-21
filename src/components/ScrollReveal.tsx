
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
  const [visivel, setVisivel] = useState(() =>
    typeof window === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !('IntersectionObserver' in window)
  )

  useEffect(() => {
    const elemento = elementoRef.current

    if (!elemento) return

    if (!('IntersectionObserver' in window)) return

    const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preferencia.matches) return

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

    function reduzirMovimento(event: MediaQueryListEvent) {
      if (event.matches) {
        setVisivel(true)
        observer.disconnect()
      }
    }

    preferencia.addEventListener('change', reduzirMovimento)

    return () => {
      observer.disconnect()
      preferencia.removeEventListener('change', reduzirMovimento)
    }
  }, [])

  return (
    <div
      ref={elementoRef}
      onFocusCapture={() => setVisivel(true)}
      style={{ transitionDelay: visivel ? `${Math.max(0, delay)}ms` : '0ms' }}
      className={`celevari-motion-reveal ${className}`}
      data-visible={visivel}
    >
      {children}
    </div>
  )
}

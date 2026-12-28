import { useEffect, useState } from 'react'

export function useGoogleLoginLoading() {
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    function restaurarPagina(event: PageTransitionEvent) {
      if (event.persisted) setLoading(false)
    }

    window.addEventListener('pageshow', restaurarPagina)
    return () => window.removeEventListener('pageshow', restaurarPagina)
  }, [])

  return [loading, setLoading] as const
}

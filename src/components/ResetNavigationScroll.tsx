import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// O navegador preserva a posição no histórico; novas navegações começam no topo.
export default function ResetNavigationScroll() {
  const { key, hash } = useLocation()
  const tipo = useNavigationType()

  useLayoutEffect(() => {
    if (tipo === 'POP' || hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [key, hash, tipo])

  return null
}

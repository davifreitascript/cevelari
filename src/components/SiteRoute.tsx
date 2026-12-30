import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { contaVerificada } from '../lib/acessoSite'

export default function SiteRoute() {
  const { session, loading } = useAuth()
  const { pathname, search, hash } = useLocation()
  if (loading) return <div role="status" className="min-h-screen grid place-items-center">Verificando acesso…</div>
  if (!contaVerificada(session)) {
    return <Navigate to={'/login?retorno=' + encodeURIComponent(pathname + search + hash)} replace />
  }
  return <Outlet />
}

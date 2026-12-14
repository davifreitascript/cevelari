
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Ativar somente após validar a recuperação de acesso.
const MFA_ADMIN_OBRIGATORIO = false

export default function ProtectedRoute() {
  const {
    session,
    loading,
    isAdmin,
    adminLoading,
    mfaLoading,
    mfaConfigurado,
    mfaVerificado,
    mfaErro,
    atualizarMfa,
  } = useAuth()

  if (loading || adminLoading || mfaLoading) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center">
        <p className="text-[#c5a46d]">
          Verificando acesso...
        </p>
      </div>
    )
  }

  if (!session || !isAdmin) {
    return <Navigate to="/admin/login" replace />
  }

  if (mfaErro) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center p-6">
        <div className="text-center max-w-md">

          <h1 className="text-xl text-[#c5a46d] mb-3">
            Não foi possível verificar sua segurança
          </h1>

          <p className="text-gray-400 text-sm mb-6">
            Por segurança, o acesso ao painel foi temporariamente bloqueado.
          </p>

          <button
            type="button"
            onClick={atualizarMfa}
            className="border border-[#c5a46d]/50 text-[#c5a46d] px-5 py-3 text-sm hover:bg-[#c5a46d]/10 transition"
          >
            Tentar novamente
          </button>

        </div>
      </div>
    )
  }

  if (mfaConfigurado && !mfaVerificado) {
    return <Navigate to="/verificar-2fa" replace />
  }

  if (MFA_ADMIN_OBRIGATORIO && !mfaConfigurado) {
    return <Navigate to="/configurar-2fa" replace />
  }

  return <Outlet />
}

import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function FormandoRoute() {
  const {
    session,
    loading,
    isFormando,
    isModerador,
    moderadorLoading,
    formandoLoading,
    mfaLoading,
    mfaConfigurado,
    mfaVerificado,
    mfaErro,
    atualizarMfa,
  } = useAuth()

  if (loading || formandoLoading || moderadorLoading || mfaLoading) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center">
        <p className="text-[#c5a46d]">
          Verificando acesso...
        </p>
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/login" replace />
  }

  if (isModerador) return <Navigate to="/moderador" replace />

  if (!isFormando) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center p-6">
        <div className="text-center">

          <h1 className="text-xl text-[#c5a46d] mb-3">
            Acesso não autorizado
          </h1>

          <p className="text-gray-400">
            Esta conta não está vinculada a um cadastro de formando.
          </p>

        </div>
      </div>
    )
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

  return <Outlet />
}
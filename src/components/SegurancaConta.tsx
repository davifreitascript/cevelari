
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function SegurancaConta() {
  const {
    session,
    isAdmin,
    isFormando,
    adminLoading,
    formandoLoading,
    mfaLoading,
    mfaConfigurado,
    mfaVerificado,
    mfaErro,
    atualizarMfa,
  } = useAuth()

  const navigate = useNavigate()

  const verificando =
    adminLoading || formandoLoading || mfaLoading

  if (!session) return null

  if (!verificando && !isAdmin && !isFormando) {
    return null
  }

  return (
    <section className="bg-[#181818] border border-[#c5a46d]/20 rounded-lg p-6">

      <div className="mb-6">

        <h2 className="text-white text-xl font-serif mb-2">
          Segurança da conta
        </h2>

        <p className="text-gray-400 text-sm">
          Gerencie a proteção e a autenticação da sua conta.
        </p>

      </div>

      <div className="border border-gray-700 rounded-md p-5">

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">

          <h3 className="text-white text-sm font-medium">
            Autenticação de dois fatores
          </h3>

          {!verificando && !mfaErro && (
            <span
              className={`text-xs px-3 py-1 rounded-full ${
                mfaConfigurado
                  ? 'bg-green-500/10 text-green-400'
                  : 'bg-amber-500/10 text-amber-400'
              }`}
            >
              {mfaConfigurado ? 'Ativada' : 'Desativada'}
            </span>
          )}

        </div>

        {verificando ? (

          <p className="text-gray-400 text-sm">
            Verificando segurança da conta...
          </p>

        ) : mfaErro ? (

          <div className="space-y-4">

            <p className="text-red-400 text-sm">
              Não foi possível consultar o status da autenticação.
            </p>

            <button
              type="button"
              onClick={atualizarMfa}
              className="border border-[#c5a46d]/50 text-[#c5a46d] px-5 py-3 text-sm hover:bg-[#c5a46d]/10 transition"
            >
              Tentar novamente
            </button>

          </div>

        ) : mfaConfigurado ? (

          <div className="space-y-4">

            <p className="text-gray-400 text-sm leading-relaxed">
              Sua conta possui um autenticador configurado.
            </p>

            {mfaVerificado ? (

              <p className="text-green-400 text-xs">
                Segundo fator validado nesta sessão.
              </p>

            ) : (

              <button
                type="button"
                onClick={() => navigate('/verificar-2fa')}
                className="w-full sm:w-auto bg-[#c5a46d] text-[#111111] px-5 py-3 text-sm font-semibold hover:bg-[#d7ba85] transition"
              >
                Verificar autenticação
              </button>

            )}

          </div>

        ) : (

          <div className="space-y-5">

            <p className="text-gray-400 text-sm leading-relaxed">
              Adicione uma camada extra de segurança à sua
              conta utilizando um aplicativo autenticador.
            </p>

            <button
              type="button"
              onClick={() => navigate('/configurar-2fa')}
              className="w-full sm:w-auto bg-[#c5a46d] text-[#111111] px-5 py-3 text-sm font-semibold hover:bg-[#d7ba85] transition"
            >
              Configurar autenticação
            </button>

          </div>

        )}

      </div>

      <p className="text-gray-500 text-xs leading-relaxed mt-5">
        Nunca compartilhe seus códigos de autenticação
        ou sua chave secreta com terceiros.
      </p>

    </section>
  )
}
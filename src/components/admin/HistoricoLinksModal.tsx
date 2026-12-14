
import { useState } from 'react'
import { Link2 } from 'lucide-react'
import EmptyState from '../EmptyState'

interface LinkCadastro {
  id: string
  created_at: string
  expira_em: string
  usado_em: string | null
}

interface HistoricoLinksModalProps {
  aberto: boolean
  onFechar: () => void
  links: LinkCadastro[]
  carregando: boolean
  falha: boolean
  onTentarNovamente: () => void
  onExcluir: (ids: string[]) => Promise<boolean>
  excluindo: boolean
}

function HistoricoLinksModal({
  aberto,
  onFechar,
  links,
  carregando,
  falha,
  onTentarNovamente,
  onExcluir,
  excluindo,
}: HistoricoLinksModalProps) {
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [confirmacaoAberta, setConfirmacaoAberta] = useState(false)

  if (!aberto) return null

  const todosSelecionados =
    links.length > 0 && selecionados.length === links.length

  function alternarSelecao(id: string) {
    setSelecionados((atuais) =>
      atuais.includes(id)
        ? atuais.filter((item) => item !== id)
        : [...atuais, id]
    )
  }

  function alternarTodos() {
    setSelecionados(todosSelecionados ? [] : links.map((link) => link.id))
  }

  function excluirSelecionados() {
    if (selecionados.length === 0) return
    setConfirmacaoAberta(true)
  }

  async function confirmarExclusao() {
    const sucesso = await onExcluir(selecionados)

    if (sucesso) {
      setSelecionados([])
      setConfirmacaoAberta(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-historico"
        className=" relative w-full max-w-3xl max-h-[85vh] overflow-hidden border border-[#c5a46d]/30 bg-[#181818] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#c5a46d]/20 p-5">
          <h3
            id="titulo-historico"
            className="text-xl font-serif text-[#c5a46d]"
          >
            Histórico de links de cadastro
          </h3>

          <button
            onClick={onFechar}
            className="text-2xl text-gray-400 transition hover:text-white"
            aria-label="Fechar histórico"
          >
            ×
          </button>
        </div>

        <div className="historico-scrollbar max-h-[65vh] overflow-y-auto p-5">
          {carregando ? (
            <p className="text-gray-400">Carregando histórico...</p>
          ) : falha ? (
            <div role="alert" className="py-8 text-center">
              <p className="text-red-400">Não foi possível carregar o histórico.</p>
              <button type="button" onClick={onTentarNovamente} className="mt-4 text-sm text-[#c5a46d] underline">Tentar novamente</button>
            </div>
          ) : links.length === 0 ? (
            <EmptyState
              icon={Link2}
              tema="escuro"
              titulo="Nenhum link gerado"
              descricao="Os links de cadastro gerados para os formandos aparecerão aqui."
            />
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input
                    type="checkbox"
                    checked={todosSelecionados}
                    onChange={alternarTodos}
                    className="accent-[#c5a46d]"
                  />
                  Selecionar todos
                </label>

                <button
                  onClick={excluirSelecionados}
                  disabled={selecionados.length === 0 || excluindo}
                  className="border border-red-500/40 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {excluindo
                    ? 'Excluindo...'
                    : `Excluir selecionados (${selecionados.length})`}
                </button>
              </div>

              <div className="space-y-4">
                {links.map((link) => {
                  const expirado = new Date(link.expira_em) <= new Date()

                  const status = link.usado_em
                    ? 'Utilizado'
                    : expirado
                      ? 'Expirado'
                      : 'Disponível'

                  const statusColor = link.usado_em
                    ? 'text-blue-400'
                    : expirado
                      ? 'text-red-400'
                      : 'text-green-400'

                  return (
                    <div
                      key={link.id}
                      className="flex items-start gap-3 border-b border-[#c5a46d]/10 pb-4 last:border-0"
                    >
                      <input
                        type="checkbox"
                        checked={selecionados.includes(link.id)}
                        onChange={() => alternarSelecao(link.id)}
                        disabled={excluindo}
                        className="mt-1 accent-[#c5a46d]"
                        aria-label={`Selecionar link gerado em ${new Date(link.created_at).toLocaleString('pt-BR')}`}
                      />

                      <div className="flex flex-1 flex-wrap justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm text-gray-300">
                            Gerado em:{' '}
                            {new Date(link.created_at).toLocaleString('pt-BR')}
                          </p>

                          <p className="text-sm text-gray-400">
                            Expira em:{' '}
                            {new Date(link.expira_em).toLocaleString('pt-BR')}
                          </p>

                          {link.usado_em && (
                            <p className="text-sm text-gray-400">
                              Utilizado em:{' '}
                              {new Date(link.usado_em).toLocaleString('pt-BR')}
                            </p>
                          )}
                        </div>

                        <span className={`text-sm font-medium ${statusColor}`}>
                          {status}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-[#c5a46d]/20 p-4">
          <button
            onClick={onFechar}
            className="border border-[#c5a46d]/40 px-5 py-2 text-sm text-[#c5a46d] transition hover:bg-[#c5a46d] hover:text-black"
          >
            Fechar
          </button>
        </div>
      </div>

      {confirmacaoAberta && !falha && !carregando && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm border border-[#c5a46d]/30 bg-[#181818] p-5 shadow-2xl">

            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center border border-red-500/30 bg-red-500/10 text-red-400">
                !
              </div>

              <div>
                <h4 className="font-serif text-lg text-[#c5a46d]">
                  Confirmar exclusão
                </h4>
                <p className="text-xs text-gray-500">
                  Ação permanente
                </p>
              </div>
            </div>

            <p className="mb-6 text-sm leading-relaxed text-gray-300">
              Você está prestes a excluir definitivamente{' '}
              <span className="font-semibold text-white">
                {selecionados.length} link(s)
              </span>
              {' '}do histórico. Essa ação não poderá ser desfeita.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setConfirmacaoAberta(false)}
                disabled={excluindo}
                className="flex-1 border border-gray-600 px-3 py-2 text-sm text-gray-300 transition hover:bg-white/5 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                onClick={confirmarExclusao}
                disabled={excluindo}
                className="flex-1 bg-red-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {excluindo ? 'Excluindo...' : 'Excluir definitivamente'}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  )
}

export default HistoricoLinksModal

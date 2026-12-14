
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

interface Formando {
  id: string
  nome: string
  curso: string
  mensagem: string | null
  foto_url: string | null
}

function Formandos() {
  const [formandos, setFormandos] = useState<Formando[]>([])
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregarFormandos() {
      setLoading(true)
      setErro('')

      const { data, error } = await supabase
        .rpc('listar_formandos_publicos')
        .order('nome', { ascending: true })

      if (error) {
        setErro('Não foi possível carregar os formandos. Tente novamente.')
        setLoading(false)
        return
      }

      setFormandos(data ?? [])
      setLoading(false)
    }

    carregarFormandos()
  }, [])

  const formandosFiltrados = useMemo(() => {
    return formandos.filter((formando) =>
      formando.nome.toLowerCase().includes(busca.toLowerCase()),
    )
  }, [formandos, busca])

  return (
    <main className="min-h-screen bg-[#f5f1e9]">
      <section className="bg-[#201e1a] px-6 py-24 text-center text-[#f5f1e9] lg:py-32">
        <p className="mb-5 text-xs uppercase tracking-[0.3em] text-[#c6a66a]">
          Quem faz parte dessa história
        </p>

        <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl">
          Nossos formandos
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-sm leading-7 text-white/55">
          Cada pessoa tem uma história única. Juntos, construímos uma jornada
          que merece ser celebrada.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-28">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#a1844f]">
              Nossa turma
            </p>

            <h2 className="mt-3 font-serif text-3xl text-[#201d19] sm:text-4xl">
              Pessoas, sonhos e conquistas
            </h2>

            <p className="mt-3 text-sm text-[#686157]">
              {loading ? 'Carregando...' : `${formandosFiltrados.length} integrantes encontrados`}
            </p>
          </div>

          <div className="w-full md:max-w-xs">
            <label
              htmlFor="busca-formando"
              className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
            >
              Buscar formando
            </label>

            <input
              id="busca-formando"
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Digite um nome..."
              className="w-full border border-[#d8d0c2] bg-white px-5 py-4 text-sm text-[#201d19] outline-none transition placeholder:text-[#a49c90] focus:border-[#a1844f]"
            />
          </div>
        </div>

        {loading && (
          <p className="py-20 text-center text-sm text-[#686157]">
            Carregando os formandos...
          </p>
        )}

        {!loading && erro && (
          <div className="py-20 text-center">
            <p className="text-sm text-red-700">{erro}</p>
          </div>
        )}

        {!loading && !erro && (
          <>
            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
              {formandosFiltrados.map((formando) => (
                <article
                  key={formando.id}
                  className="group overflow-hidden border border-[#e2dbcf] bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-[#201d19]/5"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#ded6c8]">
                    {formando.foto_url ? (
                      <img
                        src={formando.foto_url}
                        alt={`Foto de ${formando.nome}`}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#e8e0d2] to-[#c9bda9]">
                        <span className="font-serif text-7xl text-[#8c7959]/60">
                          {formando.nome.charAt(0)}
                        </span>
                      </div>
                    )}

                    <div className="absolute bottom-0 left-0 h-1 w-full bg-[#c6a66a] transition-all duration-300 group-hover:h-2" />
                  </div>

                  <div className="p-6">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#a1844f]">
                      Formando(a)
                    </p>

                    <h3 className="mt-3 font-serif text-xl text-[#201d19]">
                      {formando.nome}
                    </h3>

                    <p className="mt-2 text-xs uppercase tracking-[0.12em] text-[#8b8377]">
                      {formando.curso}
                    </p>

                    <div className="my-5 h-px w-10 bg-[#c6a66a]" />

                    <p className="text-sm leading-6 text-[#686157]">
                      {formando.mensagem || ''}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            {formandosFiltrados.length === 0 && (
              <div className="py-20 text-center">
                <h3 className="font-serif text-2xl text-[#201d19]">
                  Nenhum formando encontrado
                </h3>

                <p className="mt-3 text-sm text-[#686157]">
                  Tente pesquisar utilizando outro nome.
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  )
}

export default Formandos
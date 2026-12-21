import MonogramaCelevari from '../components/MonogramaCelevari'

import { useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { House, ArrowLeft } from 'lucide-react'

export default function NotFound() {
  const navigate = useNavigate()
  const location = useLocation()
  const tituloRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const tituloAnterior = document.title
    document.title = 'Página não encontrada | Celevari'

    window.scrollTo(0, 0)
    tituloRef.current?.focus()

    return () => {
      document.title = tituloAnterior
    }
  }, [])

  function voltar() {
    if (location.key !== 'default') {
      navigate(-1)
    } else {
      navigate('/', { replace: true })
    }
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#f5f1e9] px-6 py-16 text-center">

      {/* Elementos decorativos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full border border-[#c5a46d]/15"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-48 h-[500px] w-[500px] rounded-full border border-[#c5a46d]/15"
      />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center">

        {/* Marca */}
        <Link
          to="/"
          className="font-serif text-3xl text-[#201d19]"
        >
          <span className="cv-marca"><MonogramaCelevari className="text-[#a1844f]" /><span>Celevari<span className="text-[#a1844f]">.</span></span></span>
        </Link>

        <p className="mt-14 text-[10px] font-medium uppercase tracking-[0.35em] text-[#a1844f]">
          Um pequeno desvio
        </p>

        {/* Código do erro */}
        <div
          aria-hidden="true"
          className="select-none font-serif text-[120px] leading-none tracking-tight text-[#c5a46d] sm:text-[180px]"
        >
          404
        </div>

        <div className="my-7 h-px w-14 bg-[#c5a46d]" />

        <h1
          ref={tituloRef}
          tabIndex={-1}
          className="font-serif text-3xl text-[#201d19] outline-none sm:text-4xl"
        >
          Página não encontrada
        </h1>

        <p className="mt-5 max-w-md text-sm leading-relaxed text-[#686157] sm:text-base">
          Nem todos os caminhos levam ao destino esperado.
          A página que você procura não existe ou foi movida.
        </p>

        {/* Navegação */}
        <div className="mt-9 flex flex-col items-center gap-5">

          <Link
            to="/"
            replace
            className="inline-flex items-center justify-center gap-3 rounded-sm bg-[#201d19] px-8 py-4 text-sm font-medium text-white transition hover:bg-[#413a31] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a1844f]"
          >
            <House size={17} aria-hidden="true" />
            Voltar ao início
          </Link>

          <button
            type="button"
            onClick={voltar}
            className="inline-flex items-center gap-2 text-sm text-[#806638] transition hover:text-[#201d19] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a1844f]"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Voltar à página anterior
          </button>

        </div>

        <p className="mt-16 text-[10px] uppercase tracking-[0.3em] text-[#a1844f]">
          Celebre suas conquistas
        </p>

      </div>
    </main>
  )
}
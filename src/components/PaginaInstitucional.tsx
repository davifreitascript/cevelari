
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

interface PaginaInstitucionalProps {
  categoria: string
  titulo: string
  descricao?: string
  children: ReactNode
}

export default function PaginaInstitucional({
  categoria,
  titulo,
  descricao,
  children,
}: PaginaInstitucionalProps) {
  return (
    <main className="min-h-screen cv-institucional">

      <section className="border-b cv-inst-border cv-inst-header px-6 py-16 sm:py-24">

        <div className="mx-auto max-w-4xl text-center">

          <p className="mb-5 text-xs font-medium uppercase tracking-[0.3em] cv-inst-accent">
            {categoria}
          </p>

          <h1 className="font-serif text-4xl cv-inst-ink sm:text-5xl lg:text-6xl">
            {titulo}
          </h1>

          {descricao && (
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed cv-inst-muted sm:text-lg">
              {descricao}
            </p>
          )}

          <div className="mx-auto mt-8 h-px w-16 cv-inst-accent-line" />

        </div>

      </section>

      <section className="mx-auto max-w-4xl px-6 py-12 sm:py-16">

        <Link
          to="/"
          className="mb-10 inline-flex items-center gap-2 text-sm cv-inst-muted transition cv-inst-hover-accent"
        >
          <ArrowLeft size={16} />
          Voltar ao início
        </Link>

        <div className="space-y-12">
          {children}
        </div>

      </section>

    </main>
  )
}
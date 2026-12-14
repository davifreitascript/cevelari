
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  titulo: string
  descricao: string
  tema?: 'claro' | 'escuro'
  acao?: {
    texto: string
    onClick: () => void
  }
}

export default function EmptyState({
  icon: Icon,
  titulo,
  descricao,
  tema = 'claro',
  acao,
}: EmptyStateProps) {
  const escuro = tema === 'escuro'

  return (
    <div className="flex flex-col items-center px-6 py-16 text-center sm:py-20">

      <div
        className={`mb-6 flex h-20 w-20 items-center justify-center rounded-full ${
          escuro
            ? 'bg-[#c5a46d]/10 text-[#c5a46d]'
            : 'bg-[#eae2d3] text-[#a1844f]'
        }`}
      >
        <Icon
          size={34}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </div>

      <h3
        className={`font-serif text-2xl sm:text-3xl ${
          escuro ? 'text-white' : 'text-[#201d19]'
        }`}
      >
        {titulo}
      </h3>

      <p
        className={`mt-3 max-w-md text-sm leading-relaxed ${
          escuro ? 'text-gray-400' : 'text-[#686157]'
        }`}
      >
        {descricao}
      </p>

      {acao && (
        <button
          type="button"
          onClick={acao.onClick}
          className={`mt-7 rounded-sm px-6 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a1844f] ${
            escuro
              ? 'bg-[#c5a46d] text-[#111111] hover:bg-[#d6b982]'
              : 'bg-[#201d19] text-white hover:bg-[#413a31]'
          }`}
        >
          {acao.texto}
        </button>
      )}

    </div>
  )
}
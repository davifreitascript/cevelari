import { Link, useLocation } from 'react-router-dom'
import { House, ChevronRight } from 'lucide-react'

const paginas: Record<string, string> = {
  '/admin': 'Visão geral',
  '/admin/formandos': 'Formandos',
  '/admin/atendimentos': 'Atendimentos',
  '/admin/seguranca': 'Segurança',
}

export default function AdminBreadcrumb() {
  const { pathname } = useLocation()
  const pagina = paginas[pathname.replace(/\/$/, '')]

  return (
    <nav
      aria-label="Navegação estrutural"
      className="flex flex-wrap items-center gap-2 text-sm"
    >
      <Link
        to="/admin"
        className="flex items-center gap-2 text-[#c5a46d] transition-colors hover:text-[#e0c28e]"
      >
        <House size={15} aria-hidden="true" />
        Administração
      </Link>

      {pagina && (
        <>
          <ChevronRight
            size={14}
            className="text-gray-600"
            aria-hidden="true"
          />

          <span
            aria-current="page"
            className="text-gray-400"
          >
            {pagina}
          </span>
        </>
      )}
    </nav>
  )
}
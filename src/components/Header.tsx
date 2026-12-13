import { Link, NavLink } from 'react-router-dom'

const links = [
  { label: 'Início', to: '/' },
  { label: 'Turma', to: '/turma' },
  { label: 'Formandos', to: '/formandos' },
  { label: 'Galeria', to: '/galeria' },
  { label: 'Presentes', to: '/presentes' },
]

function Header() {
  return (
    <header className="fixed left-0 top-0 z-50 w-full border-b border-white/10 bg-[#171614]/95 backdrop-blur-md">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10">
        <Link
          to="/"
          className="font-serif text-2xl tracking-[0.12em] text-white"
        >
          Celevari<span className="text-[#c6a66a]">.</span>
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `text-[10px] uppercase tracking-[0.16em] transition ${
                  isActive
                    ? 'text-[#c6a66a]'
                    : 'text-white/70 hover:text-[#c6a66a]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  )
}

export default Header
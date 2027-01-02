import { abrirPreferenciasPrivacidade } from '../lib/privacidadePreferencias'
import MonogramaCelevari from './MonogramaCelevari'

import { Link } from 'react-router-dom'
import { Mail, UserRound, ShieldCheck } from 'lucide-react'

const linksNavegacao = [
  { titulo: 'Início', rota: '/' },
  { titulo: 'Formandos', rota: '/formandos' },
  { titulo: 'Turma', rota: '/turma' },
  { titulo: 'Galeria', rota: '/galeria' },
  { titulo: 'Presentes', rota: '/presentes' },
]

const linksInstitucionais = [
  { titulo: 'Sobre a Celevari', rota: '/sobre' },
  { titulo: 'Changelog', rota: '/changelog' },
  { titulo: 'Como funciona', rota: '/como-funciona' },
  { titulo: 'Fale conosco', rota: '/contato' },
  { titulo: 'Termos de Uso', rota: '/termos-de-uso' },
  {
    titulo: 'Política de Privacidade',
    rota: '/politica-de-privacidade',
  },
]

function Footer() {
  return (
    <footer className="cv-rodape border-t border-[#c6a66a]/10 bg-[#171614] text-white/60">
      <div className="mx-auto max-w-7xl px-6 pb-6 pt-16 lg:px-10">

        {/* Conteúdo principal */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_1fr_1.2fr] lg:gap-10">

          {/* Identidade da marca */}
          <div className="col-span-2 lg:col-span-1">
            <Link
              to="/"
              className="inline-block font-serif text-3xl tracking-[0.18em] text-[#c6a66a] transition hover:text-[#ddc18a]"
            >
              <span className="cv-marca"><MonogramaCelevari /><span>CELEVARI</span></span>
            </Link>

            <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.25em] text-[#c6a66a]">
              Celebre suas conquistas.
            </p>

            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/50">
              Conectamos pessoas e transformamos grandes
              conquistas em momentos inesquecíveis.
            </p>
          </div>

          {/* Navegação */}
          <nav aria-label="Navegação do rodapé">
            <h2 className="mb-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c6a66a]">
              Explore
            </h2>

            <ul className="space-y-3">
              {linksNavegacao.map((link) => (
                <li key={link.rota}>
                  <Link
                    to={link.rota}
                    className="text-sm transition-colors duration-200 hover:text-[#c6a66a]"
                  >
                    {link.titulo}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Institucional */}
          <nav aria-label="Links institucionais">
            <h2 className="mb-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c6a66a]">
              Institucional
            </h2>

            <ul className="space-y-3">
              {linksInstitucionais.map((link) => (
                <li key={link.rota}>
                  <Link
                    to={link.rota}
                    className="text-sm transition-colors duration-200 hover:text-[#c6a66a]"
                  >
                    {link.titulo}
                  </Link>
                </li>
              ))}
              <li><button type="button" onClick={abrirPreferenciasPrivacidade} className="text-sm transition-colors hover:text-[#c6a66a] text-left">Preferências de cookies</button></li>
            </ul>
          </nav>

          {/* Atendimento */}
          <div className="col-span-2 lg:col-span-1">
            <h2 className="mb-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#c6a66a]">
              Atendimento
            </h2>

            <p className="mb-5 text-sm leading-relaxed text-white/50">
              Precisa de ajuda? Estamos à disposição
              para esclarecer suas dúvidas.
            </p>

            <div className="space-y-4">
              <a
                href="mailto:suporte@celevari.com.br"
                className="flex items-center gap-3 text-sm transition-colors hover:text-[#c6a66a]"
              >
                <Mail
                  size={16}
                  className="shrink-0 text-[#c6a66a]"
                  aria-hidden="true"
                />

                <span className="break-all">
                  suporte@celevari.com.br
                </span>
              </a>

              <Link
                to="/login"
                className="flex items-center gap-3 text-sm transition-colors hover:text-[#c6a66a]"
              >
                <UserRound
                  size={16}
                  className="shrink-0 text-[#c6a66a]"
                  aria-hidden="true"
                />

                Área do formando
              </Link>
            </div>
          </div>

        </div>

        {/* Barra inferior */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-center md:flex-row md:text-left">

          <p className="text-xs leading-relaxed text-white/50">
            © {new Date().getFullYear()} Celevari.
            Todos os direitos reservados.
          </p>

          <div className="flex items-center justify-center gap-2">
            <ShieldCheck
              size={15}
              className="shrink-0 text-[#c6a66a]"
              aria-hidden="true"
            />

            <span className="text-xs text-white/50">
              Segurança, privacidade e transparência.
            </span>
          </div>

        </div>
      </div>
    </footer>
  )
}

export default Footer
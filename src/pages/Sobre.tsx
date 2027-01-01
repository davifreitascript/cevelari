
import { Heart, GraduationCap, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import PaginaInstitucional from '../components/PaginaInstitucional'

const valores = [
  {
    icone: GraduationCap,
    titulo: 'Conquistas',
    descricao:
      'Valorizamos cada trajetória e reconhecemos a importância de cada etapa alcançada.',
  },
  {
    icone: Heart,
    titulo: 'Conexões',
    descricao:
      'Aproximamos formandos, familiares e amigos em torno de momentos especiais.',
  },
  {
    icone: ShieldCheck,
    titulo: 'Confiança',
    descricao:
      'Buscamos oferecer uma experiência pautada na transparência, responsabilidade e segurança.',
  },
]

export default function Sobre() {
  return (
    <PaginaInstitucional
      categoria="Conheça a Celevari"
      titulo="Celebrar faz parte da jornada."
      descricao="Grandes conquistas merecem ser celebradas."
    >

      <section className="space-y-5">

        <h2 className="font-serif text-3xl cv-inst-ink">
          Nossa essência
        </h2>

        <p className="leading-relaxed cv-inst-muted">
          A Celevari nasceu com o propósito de transformar
          conquistas acadêmicas em experiências ainda mais
          significativas.
        </p>

        <p className="leading-relaxed cv-inst-muted">
          Sabemos que uma formatura representa muito mais
          do que a conclusão de um curso. Ela carrega anos
          de dedicação, desafios superados, aprendizados
          e histórias que merecem ser compartilhadas.
        </p>

        <p className="leading-relaxed cv-inst-muted">
          Por isso, desenvolvemos uma plataforma que aproxima
          formandos, familiares e amigos, criando novas
          possibilidades de celebrar e participar dessas conquistas.
        </p>

      </section>

      <section className="border-y cv-inst-border py-10">

        <p className="mb-4 text-xs uppercase tracking-[0.25em] cv-inst-accent">
          Nosso propósito
        </p>

        <h2 className="max-w-2xl font-serif text-3xl leading-snug cv-inst-ink sm:text-4xl">
          Transformar momentos de conquista em memórias
          que permanecem.
        </h2>

      </section>

      <section className="space-y-6">

        <h2 className="font-serif text-3xl cv-inst-ink">
          O que nos move
        </h2>

        <div className="grid gap-5 md:grid-cols-3">

          {valores.map(({ icone: Icone, titulo, descricao }) => (
            <article
              key={titulo}
              className="rounded-xl border cv-inst-border cv-inst-card p-6"
            >

              <Icone
                size={30}
                strokeWidth={1.4}
                className="mb-5 cv-inst-accent"
              />

              <h3 className="mb-3 font-serif text-xl cv-inst-ink">
                {titulo}
              </h3>

              <p className="text-sm leading-relaxed cv-inst-muted">
                {descricao}
              </p>

            </article>
          ))}

        </div>

      </section>

      <section className="rounded-xl cv-inst-card border cv-inst-border px-6 py-12 text-center sm:px-12">

        <p className="mb-4 text-xs uppercase tracking-[0.25em] cv-inst-accent">
          Celevari
        </p>

        <h2 className="font-serif text-3xl cv-inst-ink">
          Toda conquista tem uma história.
        </h2>

        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed cv-inst-muted">
          Conheça as histórias de quem está celebrando
          uma nova etapa da vida.
        </p>

        <Link
          to="/formandos"
          className="mt-8 inline-block cv-inst-button px-8 py-3 text-xs font-semibold uppercase tracking-widest transition"
        >
          Conhecer os formandos
        </Link>

      </section>

    </PaginaInstitucional>
  )
}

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

        <h2 className="font-serif text-3xl text-[#171614]">
          Nossa essência
        </h2>

        <p className="leading-relaxed text-gray-600">
          A Celevari nasceu com o propósito de transformar
          conquistas acadêmicas em experiências ainda mais
          significativas.
        </p>

        <p className="leading-relaxed text-gray-600">
          Sabemos que uma formatura representa muito mais
          do que a conclusão de um curso. Ela carrega anos
          de dedicação, desafios superados, aprendizados
          e histórias que merecem ser compartilhadas.
        </p>

        <p className="leading-relaxed text-gray-600">
          Por isso, desenvolvemos uma plataforma que aproxima
          formandos, familiares e amigos, criando novas
          possibilidades de celebrar e participar dessas conquistas.
        </p>

      </section>

      <section className="border-y border-[#e8e4dc] py-10">

        <p className="mb-4 text-xs uppercase tracking-[0.25em] text-[#a8874d]">
          Nosso propósito
        </p>

        <h2 className="max-w-2xl font-serif text-3xl leading-snug text-[#171614] sm:text-4xl">
          Transformar momentos de conquista em memórias
          que permanecem.
        </h2>

      </section>

      <section className="space-y-6">

        <h2 className="font-serif text-3xl text-[#171614]">
          O que nos move
        </h2>

        <div className="grid gap-5 md:grid-cols-3">

          {valores.map(({ icone: Icone, titulo, descricao }) => (
            <article
              key={titulo}
              className="rounded-xl border border-[#e8e4dc] bg-white p-6"
            >

              <Icone
                size={30}
                strokeWidth={1.4}
                className="mb-5 text-[#a8874d]"
              />

              <h3 className="mb-3 font-serif text-xl text-[#171614]">
                {titulo}
              </h3>

              <p className="text-sm leading-relaxed text-gray-500">
                {descricao}
              </p>

            </article>
          ))}

        </div>

      </section>

      <section className="rounded-xl bg-[#171614] px-6 py-12 text-center sm:px-12">

        <p className="mb-4 text-xs uppercase tracking-[0.25em] text-[#c6a66a]">
          Celevari
        </p>

        <h2 className="font-serif text-3xl text-white">
          Toda conquista tem uma história.
        </h2>

        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-white/60">
          Conheça as histórias de quem está celebrando
          uma nova etapa da vida.
        </p>

        <Link
          to="/formandos"
          className="mt-8 inline-block bg-[#c6a66a] px-8 py-3 text-xs font-semibold uppercase tracking-widest text-[#171614] transition hover:bg-[#d7ba85]"
        >
          Conhecer os formandos
        </Link>

      </section>

    </PaginaInstitucional>
  )
}
import { Link } from 'react-router-dom'
import ScrollToTop from '../components/ScrollToTop'
import ScrollReveal from '../components/ScrollReveal'
import Separador from '../components/Separador'
import HeroBackground from '../components/HeroBackground'

function Home() {
  return (
    <main className="min-h-screen bg-[#f5f1e9] text-[#201d19]">

      {/* Capa principal */}
      <section
        id="inicio"
        className="relative flex min-h-[720px] items-center overflow-hidden bg-[#171614] px-6 py-32 lg:min-h-[820px] lg:px-10"
      >
        <HeroBackground />

        <div className="relative z-10 mx-auto w-full max-w-7xl">
          <div className="max-w-3xl">
            <ScrollReveal>
              <p className="mb-7 text-xs uppercase tracking-[0.35em] text-[#c6a66a]">
                O valor de cada conquista
              </p>
            </ScrollReveal>

            <ScrollReveal delay={100}>
              <h1 className="font-serif text-5xl leading-[1.12] text-[#f5f1e9] sm:text-6xl lg:text-8xl">
                Há conquistas que merecem
                <br />
                <span className="font-light italic text-[#c6a66a]">
                  mais que aplausos.
                </span>
              </h1>
            </ScrollReveal>

            <ScrollReveal delay={200}>
              <p className="mt-8 max-w-xl text-sm leading-7 text-white/65 sm:text-base">
                Por trás de cada diploma, existem escolhas, renúncias e pessoas que tornaram essa jornada possível.
                Este é o nosso espaço para celebrar tudo o que nos trouxe até aqui.
              </p>
            </ScrollReveal>

            <ScrollReveal className="mt-10 flex flex-wrap gap-4" delay={300}>
              <Link
                to="/presentes"
                className="bg-[#c6a66a] px-8 py-4 text-xs uppercase tracking-[0.16em] text-[#171614] transition hover:bg-[#ddc18a]"
              >
                Lista de presentes
              </Link>

              <a
                href="#turma"
                className="border border-white/30 px-8 py-4 text-xs uppercase tracking-[0.16em] text-white transition hover:border-[#c6a66a] hover:text-[#c6a66a]"
              >
                Nossa trajetória
              </a>
            </ScrollReveal>
          </div>

          <ScrollReveal className="mt-20 flex items-center gap-4 text-[10px] uppercase tracking-[0.25em] text-white/40" delay={400}>
            <span className="h-px w-12 bg-[#c6a66a]" />
            Cada conquista carrega uma história.
          </ScrollReveal>
        </div>
      </section>

      {/* Apresentação da turma */}
      <section id="turma" className="px-6 py-28 lg:px-10 lg:py-36">
        <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-2 lg:items-center">
          <ScrollReveal>
            <p className="mb-5 text-xs uppercase tracking-[0.3em] text-[#a1844f]">
              O caminho até aqui
            </p>

            <h2 className="font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
              O diploma é individual.
              <span className="italic text-[#a1844f]"> A conquista, coletiva.</span>
            </h2>
          </ScrollReveal>

          <ScrollReveal className="border-l border-[#c6a66a] pl-7" delay={150}>
            <p className="text-base leading-8 text-[#686157]">
              Compartilhamos mais do que salas de aula. Dividimos dúvidas, descobertas,
              responsabilidades e sonhos. Entre dias difíceis e pequenas vitórias,
              construímos uma trajetória que agora carrega um pouco de cada um de nós.
            </p>
          </ScrollReveal>
        </div>
      </section>

      <Separador />

      {/* Presentes */}
      <section id="presentes" className="px-6 py-28 lg:px-10 lg:py-36">
        <div className="mx-auto max-w-4xl text-center">
          <ScrollReveal>
            <p className="mb-5 text-xs uppercase tracking-[0.3em] text-[#a1844f]">
              Gestos que celebram
            </p>

            <h2 className="font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
              Presentear é uma forma
              <span className="italic text-[#a1844f]"> de fazer parte.</span>
            </h2>
          </ScrollReveal>

          <ScrollReveal delay={50}>
            <Separador className="mt-7" />
          </ScrollReveal>

          <ScrollReveal delay={100}>
            <p className="mx-auto mt-7 max-w-2xl text-sm leading-8 text-[#686157]">
              Escolha um formando e transforme seu carinho em um gesto concreto.
              Independentemente do valor, cada contribuição representa uma maneira especial de celebrar essa conquista.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={200}>
            <Link
              to="/presentes"
              className="mt-9 inline-block border border-[#a1844f] px-9 py-4 text-xs uppercase tracking-[0.16em] transition hover:bg-[#a1844f] hover:text-white"
            >
              Explorar lista de presentes
            </Link>
          </ScrollReveal>
        </div>
      </section>
      
      <ScrollToTop />

    </main>
  )
}

export default Home

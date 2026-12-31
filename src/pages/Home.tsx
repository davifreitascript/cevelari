import { Link } from 'react-router-dom'
import ScrollToTop from '../components/ScrollToTop'
import ScrollReveal from '../components/ScrollReveal'
import Separador from '../components/Separador'
//import CelebrationStats from '../components/CelebrationStats'
import CelevariUniverse from '../components/CelevariUniverse'

function Home() {
  return (
    <main className="min-h-screen cv-home">

      {/* Capa principal */}
      <section
        id="inicio"
        className="relative flex min-h-[720px] items-center overflow-hidden px-6 py-32 lg:min-h-[820px] lg:px-10"
      >
        <div className="relative z-10 mx-auto w-full max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12 xl:gap-20">
            <div className="min-w-0">
                <p className="mb-7 text-xs uppercase tracking-[0.35em] cv-home-accent">
                  O valor de cada conquista
                </p>

                <h1 className="font-serif text-4xl leading-[1.12] cv-home-ink sm:text-6xl lg:text-5xl xl:text-7xl">
                  Há conquistas que merecem
                  <br />
                  <span className="font-light italic cv-home-accent">
                    mais que aplausos.
                  </span>
                </h1>

                <p className="mt-8 max-w-xl text-sm leading-7 cv-home-muted sm:text-base">
                  Por trás de cada diploma, existem escolhas, renúncias e pessoas que tornaram essa jornada possível.
                  Este é o nosso espaço para celebrar tudo o que nos trouxe até aqui.
                </p>
            </div>

            <ScrollReveal className="min-w-0 w-full max-w-xl lg:justify-self-end">
              <CelevariUniverse />
            </ScrollReveal>
          </div>

          <ScrollReveal className="mt-20 flex items-center gap-4 text-[10px] uppercase tracking-[0.25em] cv-home-muted" delay={400}>
            <span className="h-px w-12 bg-[#c6a66a]" />
            Cada conquista carrega uma história.
          </ScrollReveal>
        </div>
      </section>

      {/* Apresentação da turma */}
      <section id="turma" className="px-6 py-28 lg:px-10 lg:py-36">
        <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-2 lg:items-center">
          <ScrollReveal>
            <p className="mb-5 text-xs uppercase tracking-[0.3em] cv-home-accent">
              O caminho até aqui
            </p>

            <h2 className="font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
              O diploma é individual.
              <span className="italic cv-home-accent"> A conquista, coletiva.</span>
            </h2>
          </ScrollReveal>

          <ScrollReveal className="border-l border-[#c6a66a] pl-7" delay={150}>
            <p className="text-base leading-8 cv-home-muted">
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
            <p className="mb-5 text-xs uppercase tracking-[0.3em] cv-home-accent">
              Gestos que celebram
            </p>

            <h2 className="font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
              Presentear é uma forma
              <span className="italic cv-home-accent"> de fazer parte.</span>
            </h2>
          </ScrollReveal>

          <ScrollReveal delay={50}>
            <Separador className="mt-7" />
          </ScrollReveal>

          <ScrollReveal delay={100}>
            <p className="mx-auto mt-7 max-w-2xl text-sm leading-8 cv-home-muted">
              Escolha um formando e transforme seu carinho em um gesto concreto.
              Independentemente do valor, cada contribuição representa uma maneira especial de celebrar essa conquista.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={200}>
            <Link
              to="/presentes"
              className="mt-9 inline-block cv-home-cta border px-9 py-4 text-xs uppercase tracking-[0.16em] transition"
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

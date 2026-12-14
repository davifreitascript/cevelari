import { Link } from 'react-router-dom'
import ScrollToTop from '../components/ScrollToTop'

function Home() {
  return (
    <main className="min-h-screen bg-[#f5f1e9] text-[#201d19]">

      {/* Capa principal */}
      <section
        id="inicio"
        className="relative flex min-h-[720px] items-center overflow-hidden bg-[#171614] px-6 py-32 lg:min-h-[820px] lg:px-10"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(198,166,106,0.22),transparent_45%),linear-gradient(110deg,#171614_15%,#242019_100%)]" />
        <div className="absolute -right-32 top-1/2 h-[500px] w-[500px] -translate-y-1/2 rounded-full border border-[#c6a66a]/20 lg:h-[700px] lg:w-[700px]" />
        <div className="absolute -right-16 top-1/2 h-[380px] w-[380px] -translate-y-1/2 rounded-full border border-[#c6a66a]/20 lg:h-[550px] lg:w-[550px]" />

        <div className="relative z-10 mx-auto w-full max-w-7xl">
          <div className="max-w-3xl">
            <p className="mb-7 text-xs uppercase tracking-[0.35em] text-[#c6a66a]">
              Uma conquista para toda a vida
            </p>

            <h1 className="font-serif text-5xl leading-[1.12] text-[#f5f1e9] sm:text-6xl lg:text-8xl">
              O fim de um ciclo.
              <br />
              <span className="font-light italic text-[#c6a66a]">
                O começo de uma história.
              </span>
            </h1>

            <p className="mt-8 max-w-xl text-sm leading-7 text-white/65 sm:text-base">
              Anos de dedicação, desafios e conquistas merecem ser celebrados.
              Este é o nosso momento de transformar uma jornada em uma memória inesquecível.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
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
                Nossa história
              </a>
            </div>
          </div>

          <div className="mt-20 flex items-center gap-4 text-[10px] uppercase tracking-[0.25em] text-white/40">
            <span className="h-px w-12 bg-[#c6a66a]" />
            Uma celebração de momentos únicos
          </div>
        </div>
      </section>

      {/* Apresentação da turma */}
      <section id="turma" className="px-6 py-28 lg:px-10 lg:py-36">
        <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="mb-5 text-xs uppercase tracking-[0.3em] text-[#a1844f]">
              Nossa trajetória
            </p>

            <h2 className="font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
              Mais que uma formatura,
              <span className="italic text-[#a1844f]"> uma história.</span>
            </h2>
          </div>

          <div className="border-l border-[#c6a66a] pl-7">
            <p className="text-base leading-8 text-[#686157]">
              Foram anos de aprendizado, amizades, desafios e superação.
              Cada etapa nos trouxe até aqui. Agora, chegou a hora de celebrar
              tudo o que construímos e compartilhar essa conquista com quem
              fez parte da nossa caminhada.
            </p>
          </div>
        </div>
      </section>

      {/* Presentes */}
      <section id="presentes" className="px-6 py-28 lg:px-10 lg:py-36">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-5 text-xs uppercase tracking-[0.3em] text-[#a1844f]">
            Faça parte dessa conquista
          </p>

          <h2 className="font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
            Sua presença é especial.
            <span className="italic text-[#a1844f]"> Seu carinho também.</span>
          </h2>

          <p className="mx-auto mt-7 max-w-2xl text-sm leading-8 text-[#686157]">
            Se desejar, você poderá contribuir com a nossa celebração escolhendo
            livremente o valor da sua contribuição.
          </p>

          <Link
            to="/presentes"
            className="mt-9 inline-block border border-[#a1844f] px-9 py-4 text-xs uppercase tracking-[0.16em] transition hover:bg-[#a1844f] hover:text-white"
          >
            Conheça nossa lista de presentes
          </Link>
        </div>
      </section>
      
      <ScrollToTop />

    </main>
  )
}

export default Home
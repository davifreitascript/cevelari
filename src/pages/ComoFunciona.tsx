
import {
  UserRound,
  Gift,
  Share2,
  Heart,
  Search,
  Smartphone,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react'

import { Link } from 'react-router-dom'
import PaginaInstitucional from '../components/PaginaInstitucional'

const passosFormandos = [
  {
    icone: UserRound,
    titulo: 'Personalize seu perfil',
    descricao:
      'Receba seu acesso à plataforma e personalize seu perfil com uma foto, informações sobre sua formação e uma mensagem especial.',
  },
  {
    icone: Gift,
    titulo: 'Crie sua lista de presentes',
    descricao:
      'Adicione os presentes que deseja receber e estabeleça suas metas de contribuição.',
  },
  {
    icone: Share2,
    titulo: 'Compartilhe sua conquista',
    descricao:
      'Compartilhe a página da sua formatura com familiares, amigos e pessoas especiais.',
  },
  {
    icone: Heart,
    titulo: 'Receba contribuições',
    descricao:
      'Configure sua chave Pix, valide a autenticação de dois fatores e autorize os recebimentos. Confira os créditos no banco antes de informar o recebimento.',
  },
]

const passosConvidados = [
  {
    icone: Search,
    titulo: 'Encontre o formando',
    descricao:
      'Conheça os formandos disponíveis na plataforma e escolha quem você deseja presentear.',
  },
  {
    icone: Gift,
    titulo: 'Escolha um presente',
    descricao:
      'Explore a lista de presentes e escolha aquele para o qual deseja contribuir.',
  },
  {
    icone: Smartphone,
    titulo: 'Contribua via Pix',
    descricao:
      'Escolha o valor, utilize o QR Code ou Pix Copia e Cola no banco e confira o beneficiário antes de pagar.',
  },
  {
    icone: Heart,
    titulo: 'Faça parte dessa história',
    descricao:
      'Sua contribuição ajuda a transformar uma conquista acadêmica em um momento ainda mais especial.',
  },
]

export default function ComoFunciona() {
  return (
    <PaginaInstitucional
      categoria="Experiência Celevari"
      titulo="Celebrar nunca foi tão simples."
      descricao="Descubra como transformar grandes conquistas em momentos compartilhados."
    >

      {/* Para os formandos */}
      <section>

        <p className="mb-3 text-xs uppercase tracking-[0.25em] text-[#a8874d]">
          Sua conquista
        </p>

        <h2 className="font-serif text-3xl text-[#171614] sm:text-4xl">
          Para os formandos
        </h2>

        <p className="mt-4 max-w-2xl leading-relaxed text-gray-600">
          Personalize sua presença na Celevari e compartilhe
          essa etapa especial da sua vida com quem faz parte
          da sua história.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">

          {passosFormandos.map(
            ({ icone: Icone, titulo, descricao }, index) => (
              <article
                key={titulo}
                className="relative border border-[#e8e4dc] bg-white p-7"
              >

                <span className="absolute right-6 top-5 font-serif text-4xl text-[#c6a66a]/25">
                  {String(index + 1).padStart(2, '0')}
                </span>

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
            )
          )}

        </div>

        <Link
          to="/login"
          className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-[#a8874d] transition hover:text-[#171614]"
        >
          Acessar minha conta
          <ArrowRight size={16} />
        </Link>

      </section>

      <div className="h-px bg-[#e8e4dc]" />

      {/* Para familiares e amigos */}
      <section>

        <p className="mb-3 text-xs uppercase tracking-[0.25em] text-[#a8874d]">
          Compartilhe a alegria
        </p>

        <h2 className="font-serif text-3xl text-[#171614] sm:text-4xl">
          Para familiares e amigos
        </h2>

        <p className="mt-4 max-w-2xl leading-relaxed text-gray-600">
          Demonstre seu carinho e participe dessa conquista
          contribuindo para os presentes escolhidos pelo formando.
        </p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">

          {passosConvidados.map(
            ({ icone: Icone, titulo, descricao }, index) => (
              <article
                key={titulo}
                className="relative border border-[#e8e4dc] bg-white p-7"
              >

                <span className="absolute right-6 top-5 font-serif text-4xl text-[#c6a66a]/25">
                  {String(index + 1).padStart(2, '0')}
                </span>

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
            )
          )}

        </div>

        <Link
          to="/formandos"
          className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-[#a8874d] transition hover:text-[#171614]"
        >
          Conhecer os formandos
          <ArrowRight size={16} />
        </Link>

      </section>

      {/* Transparência */}
      <section className="border border-[#e8e4dc] bg-white p-8 sm:p-10">

        <ShieldCheck
          size={36}
          strokeWidth={1.3}
          className="mb-5 text-[#a8874d]"
        />

        <h2 className="font-serif text-2xl text-[#171614]">
          Transparência em cada contribuição
        </h2>

        <p className="mt-4 leading-relaxed text-gray-600">
          Os presentes cadastrados representam objetivos
          de contribuição financeira. A Celevari não realiza
          a venda ou a entrega dos produtos apresentados
          nas listas de presentes.
        </p>

        <p className="mt-4 leading-relaxed text-gray-600">
          O Pix é enviado diretamente ao formando, sem comissão da Celevari nesta modalidade. O recebimento é informado manualmente pelo formando após conferir seu extrato, sem confirmação bancária automática.
        </p>

      </section>

      {/* Chamada final */}
      <section className="rounded-xl bg-[#171614] px-6 py-14 text-center">

        <p className="mb-4 text-xs uppercase tracking-[0.25em] text-[#c6a66a]">
          Celevari
        </p>

        <h2 className="font-serif text-3xl text-white sm:text-4xl">
          Grandes conquistas.
          <br />
          Momentos compartilhados.
        </h2>

        <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-white/60">
          Porque celebrar é ainda mais especial quando
          estamos cercados de pessoas que fazem parte
          da nossa história.
        </p>

        <Link
          to="/presentes"
          className="mt-8 inline-block bg-[#c6a66a] px-8 py-3 text-xs font-semibold uppercase tracking-widest text-[#171614] transition hover:bg-[#d7ba85]"
        >
          Explorar presentes
        </Link>

      </section>

    </PaginaInstitucional>
  )
}
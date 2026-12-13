
import { Link } from 'react-router-dom'
import PaginaInstitucional from '../components/PaginaInstitucional'

const secoes = [
  {
    titulo: '1. Identificação da plataforma',
    paragrafos: [
      'A Celevari é uma plataforma digital administrada por Davi de Freitas Rebouças, inscrito no CPF sob o nº 082.196.085-79, com endereço em Rua Jaime Vilas Boas, nº 100, Bairro Dornel, Cidade Terra Nova, Estado da Bahia.',
      'A plataforma está disponível em formandos.vercel.app e possui como canal oficial de atendimento o e-mail suporte.celevari@gmail.com.',
    ],
  },
  {
    titulo: '2. Objeto e finalidade',
    paragrafos: [
      'A Celevari oferece recursos digitais destinados à celebração de formaturas, permitindo a criação de perfis de formandos, listas de presentes e o recebimento de contribuições financeiras.',
      'A plataforma não comercializa, fabrica ou entrega os produtos representados nas listas de presentes. Esses itens representam objetivos de contribuição financeira.',
    ],
  },
  {
    titulo: '3. Aceitação dos Termos de Uso',
    paragrafos: [
      'A utilização dos serviços sujeitos à contratação depende da ciência e da aceitação destes Termos de Uso.',
      'O usuário deverá ter acesso às condições aplicáveis antes de concluir seu cadastro ou realizar uma contribuição.',
    ],
  },
  {
    titulo: '4. Cadastro e acesso',
    paragrafos: [
      'O cadastro como formando é destinado exclusivamente a pessoas com idade igual ou superior a 18 anos.',
      'O formando deverá fornecer informações verdadeiras, completas e atualizadas, manter suas credenciais protegidas e comunicar à Celevari qualquer suspeita de acesso indevido.',
      'As contas são pessoais e intransferíveis.',
    ],
  },
  {
    titulo: '5. Listas de presentes',
    paragrafos: [
      'Os formandos poderão cadastrar objetivos de contribuição financeira, representados por presentes, experiências ou outras finalidades lícitas.',
      'As contribuições não constituem uma compra dos produtos apresentados na lista e não geram obrigação de entrega desses produtos ao contribuinte.',
      'O formando é responsável pela veracidade e legalidade das informações e imagens publicadas.',
    ],
  },
  {
    titulo: '6. Pagamentos e contribuições',
    paragrafos: [
      'As contribuições financeiras serão processadas por provedores de pagamento integrados à plataforma, conforme os meios disponibilizados no momento da operação.',
      'A confirmação de uma contribuição depende da efetiva aprovação do pagamento pelo respectivo provedor.',
      'A disponibilidade dos recursos poderá estar sujeita a prazos de processamento, verificações de segurança e condições do provedor de pagamentos.',
    ],
  },
  {
    titulo: '7. Comissão e taxas',
    paragrafos: [
      'A Celevari estabelece uma comissão fixa de 10% sobre o valor bruto de cada contribuição financeira efetivamente confirmada.',
      'A comissão é de responsabilidade do formando e será descontada do valor da contribuição, sem acréscimo ao contribuinte referente à comissão da Celevari.',
      'Em uma contribuição de R$ 100,00, a comissão da Celevari corresponde a R$ 10,00, restando R$ 90,00 ao formando antes de eventuais taxas do provedor de pagamentos.',
      'Eventuais taxas adicionais do provedor deverão ser informadas de maneira clara antes da contratação ou realização da operação.',
      'Alterações futuras na comissão serão comunicadas previamente e não modificarão retroativamente as condições de contribuições já realizadas.',
    ],
  },
  {
    titulo: '8. Cancelamentos e reembolsos',
    paragrafos: [
      'As solicitações de cancelamento e reembolso deverão ser encaminhadas pelos canais oficiais de atendimento da Celevari.',
      'Cada solicitação será analisada individualmente, considerando as circunstâncias da operação, as condições do provedor de pagamentos e a legislação aplicável.',
      'A análise individual não restringe os direitos legalmente assegurados aos usuários, incluindo eventuais direitos de arrependimento e restituição, quando aplicáveis.',
    ],
  },
  {
    titulo: '9. Obrigações dos usuários',
    paragrafos: [
      'Os usuários deverão utilizar a plataforma de maneira lícita, respeitosa e compatível com suas finalidades.',
      'É proibida a utilização da Celevari para fraudes, lavagem de dinheiro, divulgação de informações falsas, violação de direitos de terceiros, tentativas de acesso indevido ou outras atividades ilícitas.',
      'Também é proibida a publicação de conteúdo discriminatório, ofensivo ou que viole direitos de imagem, privacidade ou propriedade intelectual.',
    ],
  },
  {
    titulo: '10. Responsabilidades da Celevari',
    paragrafos: [
      'A Celevari adotará medidas técnicas e organizacionais razoáveis para promover a segurança, a disponibilidade e o funcionamento adequado de seus serviços.',
      'A plataforma poderá apresentar indisponibilidades temporárias decorrentes de manutenções, falhas técnicas ou serviços de terceiros.',
      'A Celevari responderá por suas próprias obrigações e por eventuais danos nos termos da legislação aplicável, não sendo estas disposições interpretadas como exclusão de responsabilidades legalmente estabelecidas.',
    ],
  },
  {
    titulo: '11. Propriedade intelectual',
    paragrafos: [
      'A identidade visual, os elementos gráficos, os textos próprios e os recursos tecnológicos da Celevari são protegidos pela legislação de propriedade intelectual, respeitados os direitos de terceiros.',
      'Os usuários permanecem titulares dos direitos sobre os conteúdos de sua autoria publicados na plataforma.',
      'Ao publicar conteúdo, o usuário autoriza sua exibição e reprodução na medida necessária ao funcionamento dos serviços contratados.',
    ],
  },
  {
    titulo: '12. Suspensão e encerramento de contas',
    paragrafos: [
      'A Celevari poderá restringir ou suspender contas diante de indícios fundamentados de fraude, riscos à segurança, atividades ilícitas ou violações destes termos.',
      'Sempre que possível e adequado, o usuário será informado sobre a medida adotada e poderá solicitar sua revisão pelos canais de atendimento.',
      'O encerramento de uma conta não implica a perda automática de valores legitimamente devidos ao usuário.',
    ],
  },
  {
    titulo: '13. Privacidade e proteção de dados',
    paragrafos: [
      'O tratamento de dados pessoais será realizado conforme a Política de Privacidade da Celevari e a legislação brasileira de proteção de dados.',
      'A Política de Privacidade apresenta informações sobre a coleta, utilização, armazenamento, compartilhamento e os direitos dos titulares de dados pessoais.',
    ],
  },
  {
    titulo: '14. Alterações dos Termos de Uso',
    paragrafos: [
      'Estes Termos de Uso poderão ser atualizados em razão de mudanças legais, comerciais, operacionais ou tecnológicas.',
      'Alterações relevantes serão comunicadas aos usuários pelos meios adequados, com solicitação de nova aceitação quando necessária.',
      'As alterações respeitarão os direitos adquiridos e as obrigações anteriormente constituídas.',
    ],
  },
  {
    titulo: '15. Legislação aplicável',
    paragrafos: [
      'Estes Termos de Uso são regidos pela legislação brasileira, incluindo o Código Civil, o Código de Defesa do Consumidor, o Marco Civil da Internet e a Lei Geral de Proteção de Dados Pessoais, conforme aplicáveis.',
      'Eventuais controvérsias serão submetidas ao foro competente, respeitados os direitos e as garantias previstos na legislação.',
    ],
  },
  {
    titulo: '16. Atendimento e contato',
    paragrafos: [
      'Dúvidas, solicitações, reclamações e comunicações relacionadas a estes Termos de Uso poderão ser encaminhadas pelo formulário de contato da plataforma ou pelo e-mail suporte.celevari@gmail.com.',
    ],
  },
]

export default function TermosDeUso() {
  return (
    <PaginaInstitucional
      categoria="Informações legais"
      titulo="Termos de Uso"
      descricao="Conheça as condições de utilização dos serviços da Celevari."
    >
      <div className="mx-auto max-w-4xl">

        <div className="mb-10 rounded-xl border border-[#e8e4dc] bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9b8055]">
            Documento em elaboração
          </p>

          <p className="mt-3 text-sm leading-relaxed text-neutral-600">
            Versão preliminar — 1.0
          </p>

          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            Este documento estabelece as condições
            previstas para a utilização da plataforma
            Celevari e está sujeito à revisão antes
            do lançamento comercial.
          </p>
        </div>

        <div className="divide-y divide-[#e8e4dc]">
          {secoes.map((secao) => (
            <section
              key={secao.titulo}
              className="py-8 first:pt-0"
            >
              <h2 className="mb-5 font-serif text-2xl text-neutral-900">
                {secao.titulo}
              </h2>

              <div className="space-y-4">
                {secao.paragrafos.map((paragrafo, index) => (
                  <p
                    key={index}
                    className="text-sm leading-[1.9] text-neutral-600 md:text-base"
                  >
                    {paragrafo}
                  </p>
                ))}
              </div>

              {secao.titulo.startsWith('13.') && (
                <Link
                  to="/politica-de-privacidade"
                  className="mt-5 inline-block text-sm font-medium text-[#9b8055] underline underline-offset-4"
                >
                  Consultar Política de Privacidade
                </Link>
              )}
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-2xl bg-[#181818] px-6 py-10 text-center md:px-12">
          <span className="text-xs uppercase tracking-[0.25em] text-[#c5a46d]">
            Estamos à disposição
          </span>

          <h2 className="mt-4 font-serif text-3xl text-white">
            Ficou com alguma dúvida?
          </h2>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-neutral-400">
            Entre em contato com nossa equipe para
            esclarecer dúvidas sobre os Termos de Uso
            e os serviços da Celevari.
          </p>

          <Link
            to="/contato"
            className="mt-7 inline-flex rounded-lg bg-[#c5a46d] px-7 py-3 text-sm font-semibold text-[#181818] transition hover:bg-[#d5b781]"
          >
            Fale conosco
          </Link>
        </div>

      </div>
    </PaginaInstitucional>
  )
}

import { Link } from 'react-router-dom'
import { IDENTIFICACAO_PUBLICA, VERSAO_LEGAL } from '../lib/legal'
import PaginaInstitucional from '../components/PaginaInstitucional'

const secoes = [
  {
    titulo: '1. Identificação da plataforma',
    paragrafos: [
      IDENTIFICACAO_PUBLICA,
      'A plataforma está disponível em celevari.com.br e possui como canal oficial de atendimento o e-mail suporte@celevari.com.br.',
    ],
  },
  {
    titulo: '2. Objeto e finalidade',
    paragrafos: [
      'A Celevari oferece recursos digitais destinados à celebração de formaturas, permitindo a criação de perfis de formandos, listas de presentes e o registro de contribuições financeiras.',
      'A plataforma não comercializa, fabrica ou entrega os produtos representados nas listas de presentes. Esses itens representam objetivos de contribuição financeira.',
      'Na modalidade Pix direto, a Celevari atua como fornecedora de recursos tecnológicos para geração de códigos de pagamento, organização de contribuições e acompanhamento de registros, sem realizar a custódia ou a intermediação financeira dos recursos transferidos.',
    ],
  },
  {
    titulo: '3. Aceitação dos Termos de Uso',
    paragrafos: [
      'A utilização dos serviços sujeitos à contratação depende da ciência e da aceitação destes Termos de Uso.',
      'O usuário deverá ter acesso às condições aplicáveis antes de concluir seu cadastro ou realizar uma contribuição.',
      'O aceite registra a versão dos documentos, a data e o vínculo com a respectiva conta ou contribuição.',
      'A utilização de novas funcionalidades poderá exigir a aceitação dos documentos vigentes, sem invalidar os aceites históricos ou restringir indevidamente o acesso aos registros anteriores.',
      'Nunca realize pagamentos utilizando códigos identificados como simulação ou teste.',
    ],
  },
  {
    titulo: '4. Cadastro e acesso',
    paragrafos: [
      'O cadastro como formando e a realização de contribuições são destinados exclusivamente a pessoas com idade igual ou superior a 18 anos.',
      'O formando deverá fornecer informações verdadeiras, completas e atualizadas, manter suas credenciais protegidas e comunicar à Celevari qualquer suspeita de acesso indevido.',
      'As contas são pessoais e intransferíveis.',
      'A plataforma poderá exigir aprovação administrativa, autenticação multifator e outras verificações de segurança para disponibilizar determinadas funcionalidades.',
      'O usuário não deverá compartilhar senhas, códigos de autenticação ou tokens de recuperação.',
    ],
  },
  {
    titulo: '5. Listas de presentes',
    paragrafos: [
      'Os formandos poderão cadastrar objetivos de contribuição financeira, representados por presentes, experiências ou outras finalidades lícitas.',
      'As contribuições não constituem uma compra dos produtos apresentados na lista e não geram obrigação de entrega desses produtos ao contribuinte.',
      'O formando é responsável pela veracidade e legalidade das informações e imagens publicadas.',
      'A Celevari poderá restringir a publicação de conteúdos que violem estes termos ou a legislação aplicável.',
    ],
  },
  {
    titulo: '6. Pagamentos e contribuições',
    paragrafos: [
      'No Pix direto, a Celevari gera um código de pagamento com a chave autorizada pelo formando. A transferência ocorre pelo aplicativo bancário do contribuinte, diretamente ao destinatário.',
      'Antes de pagar, confira o nome do beneficiário e o valor no aplicativo bancário. A plataforma não verifica automaticamente a titularidade da chave.',
      'Cada nova contribuição possui identificadores próprios destinados à organização, recuperação e rastreabilidade dos registros.',
      'A Celevari utiliza mecanismos de segurança criptográfica, identificação de transações, prevenção de duplicidades e verificação de integridade dos registros. Esses mecanismos não comprovam, por si só, que uma transferência financeira foi efetivamente realizada ou liquidada pela instituição bancária. Os registros anteriores à implantação desses mecanismos poderão permanecer classificados como registros legados.',
      'Após realizar a transferência, o contribuinte poderá informar à Celevari que efetuou o pagamento. Essa declaração não representa confirmação bancária, não garante a aprovação da contribuição e não aumenta automaticamente o valor arrecadado.',
      'O envio de comprovante será opcional no novo fluxo de contribuições protegidas pelos mecanismos de integridade da plataforma. Registros legados poderão estar sujeitos a procedimentos específicos de comprovação. O contribuinte não deverá realizar um novo pagamento exclusivamente porque a contribuição permanece pendente de análise.',
      'A aprovação dos registros de pagamento na Celevari é reservada à administração da plataforma. Os formandos não possuem autorização para confirmar, aprovar ou modificar unilateralmente o estado de suas contribuições financeiras.',
      'A aprovação administrativa deverá ser fundamentada em informações bancárias confiáveis, obtidas de maneira lícita e autorizada, permitindo verificar o valor, o beneficiário e a referência bancária correspondente. A apresentação de um comprovante ou de uma declaração, isoladamente, não garante a confirmação.',
      'Quando não houver informações suficientes para verificar a transferência, a contribuição poderá permanecer pendente ou ter sua declaração rejeitada. A confirmação administrativa não equivale a uma confirmação automática emitida pela instituição financeira.',
      'É proibida a utilização de comprovantes falsificados, referências bancárias pertencentes a outras operações, declarações fraudulentas ou qualquer mecanismo destinado a manipular os registros de arrecadação.',
      'A Celevari poderá impedir a utilização repetida de uma mesma referência bancária, restringir operações suspeitas e revisar registros diante de indícios fundamentados de irregularidade. A revisão ou o cancelamento de um registro na plataforma não representa o estorno da transferência bancária correspondente.',
      'Cada contribuição real deve ser de R$ 5,00 a R$ 5.000,00 e não pode ultrapassar o saldo da meta na geração. Se faltarem menos de R$ 5,00, não será gerado novo código.',
      'A geração de um código Pix não reserva valores da meta. Pagamentos simultâneos ou confirmados posteriormente poderão resultar em arrecadação superior ao objetivo inicialmente estabelecido. A Celevari não controla a liquidação das transferências realizadas pelas instituições financeiras.',
      'Os códigos poderão possuir um prazo de disponibilização na plataforma. O encerramento desse prazo, a desativação de um presente ou a alteração de uma chave Pix não garantem a invalidação bancária de um código estático anteriormente disponibilizado. O contribuinte deverá evitar a utilização de códigos antigos e realizar cada pagamento apenas uma vez.',
      'Para receber, o formando deve aceitar os documentos atuais e autorizar uma chave aleatória principal de sua titularidade. A troca da chave exige nova autorização. O formando é responsável pela exatidão dos dados bancários fornecidos. A realização de uma contribuição não exige a criação de uma conta pelo visitante.',
    ],
  },
  {
    titulo: '7. Comissão e taxas',
    paragrafos: [
      'A Celevari não cobra comissão sobre contribuições realizadas pelo Pix direto nesta modalidade. Eventuais tarifas bancárias dependem da instituição e das condições aplicáveis à conta.',
      'As condições das operações anteriores permanecem preservadas. Mudanças futuras serão comunicadas previamente, sem alteração retroativa.',
    ],
  },
  {
    titulo: '8. Cancelamentos e reembolsos',
    paragrafos: [
      'O Pix direto é transferido ao destinatário. A Celevari não recebe nem mantém os recursos e não pode estornar unilateralmente a transferência.',
      'Em caso de erro ou suspeita de fraude, procure imediatamente sua instituição financeira e comunique a Celevari pelos canais de atendimento. O destinatário poderá realizar devolução pelos mecanismos bancários disponíveis.',
      'A rejeição, revisão ou cancelamento de um registro administrativo não implica a devolução automática dos recursos.',
      'As solicitações serão tratadas conforme as circunstâncias e a legislação aplicável, sem restringir direitos legalmente assegurados.',
    ],
  },
  {
    titulo: '9. Obrigações dos usuários',
    paragrafos: [
      'Os usuários deverão utilizar a plataforma de maneira lícita, respeitosa e compatível com suas finalidades.',
      'É proibida a utilização da Celevari para fraudes, lavagem de dinheiro, divulgação de informações falsas, violação de direitos de terceiros, tentativas de acesso indevido ou outras atividades ilícitas.',
      'Também é proibida a publicação de conteúdo discriminatório, ofensivo ou que viole direitos de imagem, privacidade ou propriedade intelectual.',
      'Os formandos deverão colaborar de maneira legítima com procedimentos de verificação de contribuições, quando necessário, sem fornecer senhas ou credenciais bancárias.',
    ],
  },
  {
    titulo: '10. Responsabilidades da Celevari',
    paragrafos: [
      'A Celevari adotará medidas técnicas e organizacionais razoáveis para promover a segurança, a disponibilidade e o funcionamento adequado de seus serviços.',
      'A plataforma poderá apresentar indisponibilidades temporárias decorrentes de manutenções, falhas técnicas ou serviços de terceiros.',
      'Os registros apresentados pela plataforma refletem as informações disponíveis e os procedimentos administrativos realizados, não substituindo os registros oficiais das instituições financeiras.',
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
      'Registros financeiros e administrativos poderão ser preservados quando houver fundamento legal para sua conservação.',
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
      'Dúvidas, solicitações, reclamações e comunicações relacionadas a estes Termos de Uso poderão ser encaminhadas pelo formulário de contato da plataforma ou pelo e-mail suporte@celevari.com.br.',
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
            Pix direto ao formando
          </p>

          <p className="mt-3 text-sm leading-relaxed text-neutral-600">
            Versão {VERSAO_LEGAL} · Vigência condicionada à publicação oficial
          </p>

          <p className="mt-2 text-sm leading-relaxed text-neutral-600">
            Confira as regras para participar da turma, publicar uma lista e contribuir por Pix.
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
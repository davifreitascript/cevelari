
import { Link, useSearchParams } from 'react-router-dom'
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
      'A Celevari oferece recursos digitais destinados à celebração de formaturas, permitindo a criação de perfis de formandos, listas de presentes e o recebimento de contribuições financeiras.',
      'A plataforma não comercializa, fabrica ou entrega os produtos representados nas listas de presentes. Esses itens representam objetivos de contribuição financeira.',
    ],
  },
  {
    titulo: '3. Aceitação dos Termos de Uso',
    paragrafos: [
      'A utilização dos serviços sujeitos à contratação depende da ciência e da aceitação destes Termos de Uso.',
      'O usuário deverá ter acesso às condições aplicáveis antes de concluir seu cadastro ou realizar uma contribuição.',
      'O aceite registra a versão dos documentos e a data. O aceite anterior não substitui o desta versão. Nunca pague códigos identificados como simulação.',
    ],
  },
  {
    titulo: '4. Cadastro e acesso',
    paragrafos: [
      'O cadastro como formando e a realização de contribuições são destinados exclusivamente a pessoas com idade igual ou superior a 18 anos.',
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
      'No Pix direto, a Celevari gera um código de pagamento com a chave autorizada pelo formando. A transferência ocorre pelo aplicativo bancário do contribuinte, diretamente ao destinatário.',
      'Antes de pagar, confira o nome do beneficiário e o valor no aplicativo bancário. A plataforma não verifica automaticamente a titularidade da chave.',
      'O formando deve conferir o crédito no extrato, o valor e o TXID da contribuição. Não confirme apenas com um comprovante. Não é necessário informar o EndToEndId. Não utilize o mesmo crédito para confirmar contribuições diferentes. A confirmação exibida pela Celevari é uma declaração do formando, não uma confirmação bancária.',
      'Cada contribuição real deve ser de R$ 5,00 a R$ 5.000,00 e não pode ultrapassar o saldo da meta na geração. Se faltarem menos de R$ 5,00, não será gerado novo código.',
      'Gerar um código não reserva saldo. Pagamentos simultâneos ou confirmados com atraso podem superar a meta. Um código estático já entregue pode continuar utilizável mesmo após a desativação. Pague apenas uma vez.',
      'Para receber, o formando deve aceitar os documentos atuais e autorizar uma chave Pix principal de sua titularidade. São admitidas chaves CPF, CNPJ, telefone, e-mail e aleatória, conforme disponibilidade e validação da plataforma. A troca da chave exige nova autorização. A contribuição não exige conta do visitante.',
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
      'As solicitações serão tratadas conforme as circunstâncias e a legislação aplicável, sem restringir direitos legalmente assegurados.',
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
      'Dúvidas, solicitações, reclamações e comunicações relacionadas a estes Termos de Uso poderão ser encaminhadas pelo formulário de contato da plataforma ou pelo e-mail suporte@celevari.com.br.',
    ],
  },
]

const complementosMarketplace: Record<string, string[]> = {
  "6": [
    "No Mercado Pago, quando habilitado, o formando autoriza a conexão de sua própria conta elegível por OAuth e deverá cumprir os requisitos de identificação e recebimento do provedor. O pagamento é processado pelo Mercado Pago, sem custódia pela Celevari.",
    "A confirmação automática depende da consulta autenticada ao provedor e da correspondência entre referência, valor, destinatário e comissão. Pagamento aprovado não significa necessariamente saldo disponível para saque. Tentativas pendentes ou divergentes podem exigir revisão; não repita uma tentativa cuja criação não esteja confirmada.",
    "Na produção, a habilitação de pagamentos depende da validação da integração. Em homologação, as contas e pagamentos são fictícios; não realize transferências reais."
  ],
  "7": [
    "Nas contribuições pelo Mercado Pago, a comissão da Celevari é de 5% por padrão, configurável entre 3% e 7%. A porcentagem e o valor aplicáveis são informados antes da geração do pagamento e registrados na contribuição. A comissão é definida em relação ao valor bruto da contribuição e será deduzida pelo split 1:1, observadas as tarifas, a ordem de deduções e as condições do Mercado Pago. Exemplo: em R$ 100,00 com taxa de 5%, R$ 5,00 correspondem à comissão, antes de considerar tarifas do provedor.",
    "Nenhuma alteração de comissão se aplica retroativamente."
  ],
  "8": [
    "No Mercado Pago, devoluções, cancelamentos e contestações seguem os mecanismos do provedor, as condições do vendedor e a legislação aplicável. A Celevari acompanhará os estados registrados e auxiliará pelo canal de suporte; a possibilidade e o valor da devolução dependem da operação, sem prejuízo dos direitos legais."
  ],
  "12": [
    "A desconexão ou suspensão impede novas operações pela integração, sem extinguir os deveres relacionados aos pagamentos anteriores, conciliação, devoluções ou disputas."
  ]
}
const secoesMarketplace = secoes.map(secao => ({...secao, paragrafos: [...secao.paragrafos.map(p => p.replace('Para receber, o formando','Para receber pelo Pix direto, o formando').replace('Cada contribuição real','Cada contribuição via Pix direto').replace('Gerar um código não reserva saldo','Gerar um código de Pix direto não reserva saldo').replace('Mercado Pago: tratamento relacionado ao histórico de operações anteriores, quando aplicável.','Mercado Pago: processamento, divisão de pagamentos, conciliação, prevenção a fraudes e devoluções, além do histórico de operações, conforme aplicável.')), ...(complementosMarketplace[secao.titulo.split('.')[0]] ?? [])]}))

export default function TermosDeUso() {
  const [params] = useSearchParams()
  const producao = import.meta.env.VITE_SUPABASE_URL === 'https://gspxzzwlpbubbzhxhfpi.supabase.co'
  const marketplace = (producao || import.meta.env.VITE_SUPABASE_URL === 'https://lutsejvjiinjvzgrjtrw.supabase.co') && params.get('versao') === '1.6'
  return (
    <PaginaInstitucional
      categoria="Informações legais"
      titulo="Termos de Uso"
      descricao="Conheça as condições de utilização dos serviços da Celevari."
    >
      <div className="mx-auto max-w-4xl">

        <div className="mb-10 rounded-xl border cv-inst-border cv-inst-card p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] cv-inst-accent">
            {marketplace ? (producao ? 'Integração Mercado Pago' : 'Pix direto e Mercado Pago · homologação') : 'Pix direto ao formando'}
          </p>

          <p className="mt-3 text-sm leading-relaxed cv-inst-muted">
            Versão {marketplace ? (producao ? '1.6 · Mercado Pago' : '1.6 (homologação)') : VERSAO_LEGAL}
          </p>

          <p className="mt-2 text-sm leading-relaxed cv-inst-muted">
            Confira as regras para participar da turma, publicar uma lista e contribuir por Pix.
          </p>
          {producao && (marketplace ? <p className="mt-3 text-sm cv-inst-muted">Esta versão rege a conexão de contas Mercado Pago. A realização de pagamentos está condicionada à liberação do serviço. A versão 1.5 permanece aplicável ao Pix direto e seus registros.</p> : <Link to="/termos-de-uso?versao=1.6" className="mt-3 inline-block text-sm underline cv-inst-accent">Consultar versão 1.6 — Mercado Pago</Link>)}
        </div>

        <section className="mb-10 rounded-xl border cv-inst-border-accent cv-inst-card p-6" aria-labelledby="aviso-acesso">
          <h2 id="aviso-acesso" className="font-serif text-xl cv-inst-ink">Aviso de acesso vigente · 30/12/2026</h2>
          <p className="mt-3 text-sm leading-relaxed cv-inst-muted">Desde 30/12/2026, a navegação na Celevari e o início de novas contribuições pela interface do site exigem uma conta com e-mail verificado. Até 01/01/2027, o acesso ao painel de formando dependia de aprovação administrativa. A partir dessa data, o cadastro de formando pode ser concluído após confirmação do e-mail e aceite dos documentos, sem aprovação manual. Os controles de segurança, moderação e publicação de perfis permanecem aplicáveis. A referência a contribuições sem conta na seção de pagamentos diz respeito ao fluxo anterior. Códigos Pix já emitidos e condições financeiras anteriores permanecem sujeitos às regras aplicáveis à respectiva operação.</p>
          <p className="mt-2 text-sm cv-inst-muted">Este aviso operacional não altera as versões anteriores dos documentos nem as condições de pagamento.</p>
        </section>
        <div className="divide-y cv-inst-divide">
          {(marketplace ? secoesMarketplace : secoes).map((secao) => (
            <section
              key={secao.titulo}
              className="py-8 first:pt-0"
            >
              <h2 className="mb-5 font-serif text-2xl cv-inst-ink">
                {secao.titulo}
              </h2>

              <div className="space-y-4">
                {secao.paragrafos.map((paragrafo, index) => (
                  <p
                    key={index}
                    className="text-sm leading-[1.9] cv-inst-muted md:text-base"
                  >
                    {paragrafo}
                  </p>
                ))}
              </div>

              {secao.titulo.startsWith('13.') && (
                <Link
                  to={marketplace ? '/politica-de-privacidade?versao=1.6' : '/politica-de-privacidade'}
                  className="mt-5 inline-block text-sm font-medium cv-inst-accent underline underline-offset-4"
                >
                  Consultar Política de Privacidade
                </Link>
              )}
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-2xl cv-inst-card border cv-inst-border px-6 py-10 text-center md:px-12">
          <span className="text-xs uppercase tracking-[0.25em] cv-inst-accent">
            Estamos à disposição
          </span>

          <h2 className="mt-4 font-serif text-3xl cv-inst-ink">
            Ficou com alguma dúvida?
          </h2>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed cv-inst-muted">
            Entre em contato com nossa equipe para
            esclarecer dúvidas sobre os Termos de Uso
            e os serviços da Celevari.
          </p>

          <Link
            to="/contato"
            className="mt-7 inline-flex rounded-lg cv-inst-button px-7 py-3 text-sm font-semibold transition"
          >
            Fale conosco
          </Link>
        </div>

      </div>
    </PaginaInstitucional>
  )
}

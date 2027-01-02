
import { Link, useSearchParams } from 'react-router-dom'
import { abrirPreferenciasPrivacidade } from '../lib/privacidadePreferencias'
import { IDENTIFICACAO_PUBLICA, VERSAO_LEGAL } from '../lib/legal'
import PaginaInstitucional from '../components/PaginaInstitucional'

const secoes = [
  {
    titulo: '1. Identificação do controlador',
    paragrafos: [
      IDENTIFICACAO_PUBLICA,
      'O responsável pela plataforma atua como controlador dos dados pessoais tratados no âmbito de suas atividades, conforme a Lei Geral de Proteção de Dados Pessoais (LGPD).',
      'As solicitações relacionadas à privacidade poderão ser encaminhadas ao e-mail suporte@celevari.com.br.',
    ],
  },
  {
    titulo: '2. Abrangência desta política',
    paragrafos: [
      'Esta Política de Privacidade aplica-se aos formandos, contribuintes, visitantes e demais pessoas que utilizam os serviços da Celevari.',
      'Seu objetivo é apresentar de maneira transparente como os dados pessoais são coletados, utilizados, armazenados, compartilhados e protegidos.',
    ],
  },
  {
    titulo: '3. Dados pessoais coletados',
    paragrafos: [
      'Dados cadastrais: nome, endereço de e-mail, curso e demais informações necessárias à criação e administração da conta.',
      'Dados de perfil: fotografia, mensagem pessoal, informações acadêmicas e conteúdos publicados pelo formando.',
      'Dados financeiros: tipo e valor da chave Pix, nome e cidade do titular, valores, identificadores, registros de autorização e declarações de recebimento. A chave utilizada poderá ser conservada no histórico da contribuição.',
      'Dados dos contribuintes: nome, endereço de e-mail quando informado e informações relacionadas às contribuições realizadas.',
      'Registros de ciência da política e aceite dos termos: versões dos documentos, data e vínculo com o cadastro ou a contribuição. Esses registros servem à comprovação da manifestação, segurança e cumprimento de obrigações; a ciência desta política não constitui consentimento geral para todo tratamento.',
      'Dados de atendimento: nome, e-mail, assunto, mensagens encaminhadas e histórico de atendimento.',
      'Dados técnicos: endereço IP, informações do navegador, identificadores de sessão, registros de acesso e informações necessárias à segurança da plataforma, conforme os recursos utilizados.',
    ],
  },
  {
    titulo: '4. Finalidades do tratamento',
    paragrafos: [
      'Os dados pessoais são tratados para permitir o cadastro e a autenticação dos usuários, administrar perfis e listas de presentes, processar contribuições financeiras e prestar atendimento.',
      'Também poderão ser utilizados para prevenir fraudes, proteger contas, solucionar problemas técnicos, cumprir obrigações legais e exercer regularmente direitos.',
      'Nesta fase, a Celevari não utiliza os dados pessoais para o envio de e-mails promocionais.',
    ],
  },
  {
    titulo: '5. Bases legais do tratamento',
    paragrafos: [
      'O tratamento de dados pessoais poderá ser fundamentado na execução de contratos e procedimentos preliminares relacionados aos serviços solicitados pelo titular.',
      'Também poderão ser utilizadas, conforme a finalidade e os requisitos legais, as bases de cumprimento de obrigação legal ou regulatória, exercício regular de direitos, legítimo interesse e consentimento.',
      'Quando o tratamento depender de consentimento, este poderá ser revogado pelo titular, respeitados os tratamentos anteriormente realizados de maneira legítima.',
    ],
  },
  {
    titulo: '6. Visibilidade dos perfis',
    paragrafos: [
      'Os perfis dos formandos poderão ser disponibilizados publicamente após a autorização de publicação.',
      'As informações públicas poderão incluir nome, fotografia, curso, mensagem pessoal e lista de presentes.',
      'Por se tratar de conteúdo público, essas informações poderão ser visualizadas por visitantes, compartilhadas por terceiros e eventualmente indexadas por mecanismos de busca.',
      'A chave Pix não aparece diretamente no perfil público, mas quem tiver acesso ao código Pix pode extrair e compartilhar a chave, o nome e a cidade do recebedor. Se a chave for CPF, CNPJ, telefone ou e-mail, esse dado poderá ser exposto. A chave aleatória oferece mais privacidade, mas não garante anonimato.',
      'A história da turma, as fotos publicadas pela administração e suas legendas são públicas. Rascunhos ficam restritos à administração. Para solicitar a retirada de uma imagem, informe a página e descreva a foto pelo canal de privacidade.',
      'O formando poderá solicitar a retirada de seu perfil da exibição pública pelos canais de atendimento.',
    ],
  },
  {
    titulo: '7. Compartilhamento de dados',
    paragrafos: [
      'A Celevari poderá compartilhar dados pessoais na medida necessária à prestação de seus serviços, à segurança da plataforma e ao cumprimento de obrigações legais.',
      'Entre os fornecedores tecnológicos utilizados ou previstos na operação da plataforma estão:',
      'Supabase: infraestrutura de banco de dados, autenticação e armazenamento de arquivos.',
      'Vercel: hospedagem e disponibilização da aplicação.',
      'Mercado Pago: tratamento relacionado ao histórico de operações anteriores, quando aplicável.',
      'Google: autenticação por conta Google e serviços de comunicação por e-mail.',
      'Cloudflare: mecanismos de proteção contra robôs, fraudes e solicitações automatizadas.',
      'Resend: infraestrutura de envio de notificações por e-mail.',
      'Os fornecedores poderão realizar tratamentos próprios de dados, conforme suas respectivas responsabilidades e políticas de privacidade.',
      'A Celevari não comercializa dados pessoais de seus usuários.',
    ],
  },
  {
    titulo: '8. Processamento de pagamentos',
    paragrafos: [
      'No Pix direto, a Celevari gera o código com os dados de recebimento autorizados pelo formando. O pagamento ocorre na instituição financeira do contribuinte, sem custódia de recursos pela Celevari.',
      'A chave Pix, nome e cidade do titular são incorporados ao código de pagamento. O contribuinte e sua instituição financeira podem ter acesso a esses dados.',
      'São armazenados registros de contribuição e de recebimento informado pelo formando, incluindo valor, TXID e data de confirmação. A confirmação manual não exige EndToEndId. Referências bancárias fornecidas anteriormente podem constar do histórico. A Celevari não consulta automaticamente o extrato bancário nem verifica a titularidade da chave.',
      'O tratamento realizado pelas instituições financeiras segue suas respectivas políticas de privacidade.',
    ],
  },
  {
    titulo: '9. Cookies e armazenamento local',
    paragrafos: [
      'A plataforma poderá utilizar cookies, armazenamento local do navegador e tecnologias semelhantes para manter sessões autenticadas, preservar informações temporárias e viabilizar funcionalidades essenciais.',
      'Esses recursos também poderão ser utilizados para segurança, prevenção de abusos e continuidade de operações iniciadas pelo usuário. O navegador conserva a referência e o token de recuperação da tentativa durante a sessão. Não compartilhe esses dados de recuperação.',
      'O usuário poderá administrar essas tecnologias nas configurações de seu navegador, observando que sua desativação poderá comprometer determinadas funcionalidades.',
      'A eventual utilização futura de tecnologias não essenciais será avaliada conforme suas finalidades e os requisitos legais aplicáveis.',
    ],
  },
  {
    titulo: '10. Armazenamento e retenção',
    paragrafos: [
      'Os dados pessoais serão mantidos pelo período necessário ao cumprimento das finalidades para as quais foram coletados.',
      'Determinadas informações poderão ser conservadas após o encerramento da conta quando necessárias ao cumprimento de obrigações legais, regulatórias, fiscais, à prevenção de fraudes ou ao exercício regular de direitos, observadas as hipóteses legais aplicáveis.',
      'Quando não houver fundamento legítimo para a continuidade do tratamento, os dados deverão ser eliminados ou anonimizados, conforme aplicável.',
    ],
  },
  {
    titulo: '11. Segurança das informações',
    paragrafos: [
      'A Celevari adota medidas técnicas e organizacionais destinadas à proteção dos dados pessoais contra acessos não autorizados, alterações indevidas, perdas e divulgações inadequadas.',
      'Essas medidas incluem mecanismos de autenticação, controle de permissões, proteção das comunicações e restrições de acesso às informações armazenadas.',
      'Embora sejam adotadas medidas de proteção, nenhum sistema tecnológico está completamente livre de riscos.',
      'Eventuais incidentes de segurança serão avaliados e tratados conforme as obrigações previstas na legislação aplicável.',
    ],
  },
  {
    titulo: '12. Direitos dos titulares',
    paragrafos: [
      'Nos termos da LGPD, os titulares poderão solicitar a confirmação da existência de tratamento, acesso aos dados pessoais e correção de informações incompletas, inexatas ou desatualizadas.',
      'Também poderão solicitar anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a legislação.',
      'Outros direitos incluem a portabilidade, informações sobre compartilhamento, revogação do consentimento, oposição ao tratamento nas hipóteses legais e revisão de decisões exclusivamente automatizadas, quando aplicáveis.',
      'O titular poderá exercer seus direitos pelos canais oficiais de atendimento e apresentar petições perante a Autoridade Nacional de Proteção de Dados (ANPD), conforme previsto em lei.',
      'A Celevari poderá solicitar informações proporcionais e necessárias para confirmar a identidade do solicitante e proteger seus dados contra acessos indevidos.',
    ],
  },
  {
    titulo: '13. Exclusão de conta',
    paragrafos: [
      'A Celevari prevê disponibilizar aos formandos uma funcionalidade de solicitação de exclusão de conta diretamente em seu painel.',
      'Enquanto essa funcionalidade não estiver disponível, as solicitações poderão ser encaminhadas pelos canais oficiais de atendimento.',
      'A exclusão da conta poderá resultar na desativação do acesso, retirada do perfil público e eliminação dos dados pessoais cuja conservação não seja necessária.',
      'A existência de transações pendentes poderá exigir procedimentos adicionais para o encerramento operacional da conta, sem afastar os direitos do titular.',
      'Informações cuja conservação seja legalmente necessária poderão permanecer armazenadas pelo período aplicável.',
    ],
  },
  {
    titulo: '14. Transferência internacional de dados',
    paragrafos: [
      'Em razão da utilização de fornecedores internacionais de tecnologia, determinados dados pessoais poderão ser armazenados ou processados fora do território brasileiro.',
      'As transferências internacionais deverão observar as hipóteses, os mecanismos e as garantias previstos na LGPD e na regulamentação aplicável da ANPD.',
    ],
  },
  {
    titulo: '15. Dados de crianças e adolescentes',
    paragrafos: [
      'O cadastro como formando é destinado exclusivamente a pessoas com idade igual ou superior a 18 anos.',
      'Caso seja identificado tratamento de dados de crianças ou adolescentes, a Celevari avaliará as medidas necessárias considerando seu melhor interesse e as exigências legais aplicáveis.',
    ],
  },
  {
    titulo: '16. Comunicações por e-mail',
    paragrafos: [
      'A Celevari poderá enviar comunicações relacionadas à autenticação, segurança da conta, atendimento, operações financeiras e funcionamento dos serviços.',
      'Essas comunicações possuem finalidade operacional e não constituem campanhas promocionais.',
      'Nesta fase, não serão enviados e-mails de marketing aos usuários.',
    ],
  },
  {
    titulo: '17. Atualizações desta política',
    paragrafos: [
      'Esta Política de Privacidade poderá ser atualizada para refletir mudanças legais, tecnológicas, operacionais ou comerciais.',
      'Alterações relevantes serão comunicadas pelos meios adequados, observando os direitos dos titulares e a necessidade de novo consentimento quando aplicável.',
    ],
  },
  {
    titulo: '18. Contato e privacidade',
    paragrafos: [
      'Dúvidas, solicitações e comunicações relacionadas ao tratamento de dados pessoais poderão ser encaminhadas pelo formulário de contato da Celevari ou pelo e-mail suporte@celevari.com.br.',
      'As solicitações serão analisadas conforme sua natureza e os prazos previstos na legislação aplicável.',
    ],
  },
]

const complementosMarketplace: Record<string, string[]> = {
  "3": [
    "No Mercado Pago, quando habilitado, são tratados o identificador da conta vendedora, credenciais de autorização OAuth, referências de pagamento, valores, comissão, estados, devoluções e registros técnicos de conciliação. Dados do pagador, como e-mail e documento, serão solicitados apenas quando necessários ao processamento pelo provedor. Em homologação, use apenas contas e dados fictícios; na produção, os dados reais serão utilizados nos limites necessários."
  ],
  "4": [
    "Os dados de pagamento também permitem verificar o destinatário, conciliar transações, evitar duplicidades, registrar comissões e tratar divergências, devoluções e contestações."
  ],
  "8": [
    "No Mercado Pago, o provedor recebe os dados necessários ao pagamento e à divisão da contribuição entre formando e Celevari. A Celevari consulta os estados por API e recebe notificações autenticadas, sem acessar o extrato bancário do formando. Uma confirmação do provedor não representa garantia de disponibilidade imediata dos recursos."
  ],
  "10": [
    "A autorização da conta vendedora e os registros de pagamento são conservados conforme a necessidade de conexão, conciliação e obrigações legais. O encerramento da conexão interrompe novas cobranças; credenciais não necessárias devem ser revogadas ou eliminadas, e registros necessários a operações pendentes podem continuar protegidos."
  ],
  "11": [
    "As credenciais OAuth são mantidas no servidor, em armazenamento protegido e com acesso restrito. Não devem ser compartilhadas por chat ou inseridas em campos públicos; notificações e consultas são validadas antes de atualizar o estado financeiro."
  ]
}
const secoesMarketplace = secoes.map(secao => ({...secao, paragrafos: [...secao.paragrafos.map(p => p.replace('Para receber, o formando','Para receber pelo Pix direto, o formando').replace('Cada contribuição real','Cada contribuição via Pix direto').replace('Gerar um código não reserva saldo','Gerar um código de Pix direto não reserva saldo').replace('Mercado Pago: tratamento relacionado ao histórico de operações anteriores, quando aplicável.','Mercado Pago: processamento, divisão de pagamentos, conciliação, prevenção a fraudes e devoluções, além do histórico de operações, conforme aplicável.')), ...(complementosMarketplace[secao.titulo.split('.')[0]] ?? [])]}))

export default function PoliticaDePrivacidade() {
  const [params] = useSearchParams()
  const producao = import.meta.env.VITE_SUPABASE_URL === 'https://gspxzzwlpbubbzhxhfpi.supabase.co'
  const marketplace = (producao || import.meta.env.VITE_SUPABASE_URL === 'https://lutsejvjiinjvzgrjtrw.supabase.co') && params.get('versao') === '1.6'
  return (
    <PaginaInstitucional
      categoria="Informações legais"
      titulo="Política de Privacidade"
      descricao="Conheça como a Celevari trata e protege seus dados pessoais."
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
            Saiba quais dados aparecem no site, no código Pix e nos registros de contribuição.
          </p>
          {producao && (marketplace ? <p className="mt-3 text-sm cv-inst-muted">Esta versão rege a conexão de contas Mercado Pago. A realização de pagamentos está condicionada à liberação do serviço. A versão 1.5 permanece aplicável ao Pix direto e seus registros.</p> : <Link to="/politica-de-privacidade?versao=1.6" className="mt-3 inline-block text-sm underline cv-inst-accent">Consultar versão 1.6 — Mercado Pago</Link>)}
        </div>

        <section className="mb-10 rounded-xl border cv-inst-border-accent cv-inst-card p-6" aria-labelledby="aviso-acesso">
          <h2 id="aviso-acesso" className="font-serif text-xl cv-inst-ink">Aviso de acesso vigente · 30/12/2026</h2>
          <p className="mt-3 text-sm leading-relaxed cv-inst-muted">Desde 30/12/2026, o acesso às páginas do site é reservado a contas verificadas. Para o cadastro de visitante, tratamos o e-mail, o identificador da conta, os registros técnicos de autenticação e a versão e data do aceite dos documentos. Esses registros ficam separados dos cadastros de formandos e das contribuições. Os documentos legais e os canais de autenticação continuam acessíveis antes do cadastro.</p>
          <p className="mt-2 text-sm cv-inst-muted">Este aviso operacional não altera as versões anteriores dos documentos nem as condições de pagamento.</p>
        </section>
        <section className="mb-10 rounded-xl border cv-inst-border-accent cv-inst-card p-6" aria-labelledby="aviso-cookies">
          <h2 id="aviso-cookies" className="font-serif text-xl cv-inst-ink">Aviso de cookies e armazenamento local · 02/01/2027</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed cv-inst-muted">
            <p>A Celevari usa tecnologias essenciais para manter a sessão autenticada (Supabase), preservar operações temporárias, conduzir a verificação humana e prevenir abuso (Cloudflare e Vercel), recuperar operações Pix, lembrar notificações já lidas e registrar sua escolha de privacidade. Os dados de sessão e de segurança têm duração conforme a operação e o serviço usado; os dados de Pix e retorno de login ficam na sessão da aba, e os registros de leitura podem permanecer no navegador até serem substituídos ou removidos.</p>
            <p>Com sua autorização, o armazenamento local também preserva o tema e a largura ou o estado do menu lateral entre visitas. Essas preferências ficam no navegador, e não são transmitidas ao servidor por esta funcionalidade. Você pode recusá-las sem perder acesso à conta, à IA ou aos presentes; a aparência continua ajustável durante a navegação.</p>
            <p>Nesta versão, não há integração de rastreadores opcionais de publicidade ou de análise de navegação na aplicação. Serviços de hospedagem, autenticação, prevenção de abuso ou pagamento podem tratar informações técnicas necessárias à operação e, quando usados, aplicar suas próprias políticas de cookies.</p>
            <p>A escolha é registrada neste navegador por até 180 dias, com a versão do aviso, sua decisão e a data, sem vinculação à conta. Você poderá alterá-la ou revogá-la gratuitamente pelo botão abaixo ou pelo rodapé. A revogação remove os dados de personalização salvos e impede novas gravações opcionais; não elimina sessões, registros essenciais ou dados mantidos legitimamente no servidor. Após o prazo, a persistência opcional depende de nova escolha.</p>
            <p>Este aviso detalha a operação do armazenamento e não altera as condições de pagamento nem os aceites contratuais anteriores.</p>
          </div>
          <button type="button" onClick={abrirPreferenciasPrivacidade} className="mt-4 inline-flex rounded-lg border cv-inst-border-accent px-4 py-3 text-sm font-semibold cv-inst-accent transition cv-inst-hover-surface">Gerenciar preferências de cookies</button>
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
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-2xl cv-inst-card border cv-inst-border px-6 py-10 text-center md:px-12">
          <span className="text-xs uppercase tracking-[0.25em] cv-inst-accent">
            Privacidade e transparência
          </span>

          <h2 className="mt-4 font-serif text-3xl cv-inst-ink">
            Seus dados, seus direitos.
          </h2>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed cv-inst-muted">
            Entre em contato para esclarecer dúvidas
            sobre privacidade ou solicitar o exercício
            dos seus direitos como titular de dados.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              to="/contato"
              className="inline-flex rounded-lg cv-inst-button px-7 py-3 text-sm font-semibold transition"
            >
              Fale conosco
            </Link>

            <Link
              to={marketplace ? '/termos-de-uso?versao=1.6' : '/termos-de-uso'}
              className="inline-flex rounded-lg border cv-inst-border-accent px-7 py-3 text-sm font-medium cv-inst-accent transition cv-inst-hover-surface"
            >
              Termos de Uso
            </Link>
          </div>
        </div>

      </div>
    </PaginaInstitucional>
  )
}

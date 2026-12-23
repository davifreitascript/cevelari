
import { Link } from 'react-router-dom'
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
      'Dados financeiros: tipo e valor da chave Pix, nome e cidade do titular, valores, identificadores, registros de autorização, TXID, referências bancárias e estados das contribuições. A chave utilizada poderá ser conservada no histórico da contribuição quando necessário e legalmente fundamentado.',
      'Dados relacionados à confirmação de pagamentos: declarações de pagamento, comprovantes quando enviados, referências bancárias, informações necessárias à verificação da transferência, decisões administrativas, justificativas e registros de auditoria.',
      'Os comprovantes poderão conter informações pessoais adicionais. O usuário deverá evitar o envio de informações desnecessárias, extratos bancários integrais, senhas, credenciais de acesso e dados financeiros não relacionados à contribuição.',
      'Dados dos contribuintes: nome, endereço de e-mail quando informado e informações relacionadas às contribuições realizadas.',
      'Registros de ciência da política e aceite dos termos: versões dos documentos, data e vínculo com o cadastro ou a contribuição. Esses registros servem à comprovação da manifestação, segurança e cumprimento de obrigações; a ciência desta política não constitui consentimento geral para todo tratamento.',
      'Dados de atendimento: nome, e-mail, assunto, mensagens encaminhadas e histórico de atendimento.',
      'Dados técnicos: endereço IP, informações do navegador, identificadores de sessão, registros de acesso e informações necessárias à segurança da plataforma, conforme os recursos utilizados.',
    ],
  },
  {
    titulo: '4. Finalidades do tratamento',
    paragrafos: [
      'Os dados pessoais são tratados para permitir o cadastro e a autenticação dos usuários, administrar perfis e listas de presentes, gerar e acompanhar contribuições financeiras, analisar declarações de pagamento, verificar informações relacionadas às contribuições, prevenir duplicidades, proteger a integridade dos registros e prestar atendimento.',
      'Também poderão ser utilizados para prevenir fraudes, proteger contas, solucionar problemas técnicos, cumprir obrigações legais e exercer regularmente direitos.',
      'Nesta fase, a Celevari não utiliza os dados pessoais para o envio de e-mails promocionais.',
    ],
  },
  {
    titulo: '5. Bases legais do tratamento',
    paragrafos: [
      'O tratamento de dados pessoais poderá ser fundamentado na execução de contratos e procedimentos preliminares relacionados aos serviços solicitados pelo titular.',
      'Também poderão ser utilizadas, conforme a finalidade e os requisitos legais, as bases de cumprimento de obrigação legal ou regulatória, exercício regular de direitos, legítimo interesse e consentimento.',
      'Quando utilizado o legítimo interesse, deverão ser observados os direitos e as legítimas expectativas dos titulares, bem como a necessidade e a proporcionalidade do tratamento.',
      'Quando o tratamento depender de consentimento, este poderá ser revogado pelo titular, respeitados os tratamentos anteriormente realizados de maneira legítima.',
    ],
  },
  {
    titulo: '6. Visibilidade dos perfis',
    paragrafos: [
      'Os perfis dos formandos poderão ser disponibilizados publicamente após a autorização de publicação.',
      'As informações públicas poderão incluir nome, fotografia, curso, mensagem pessoal e lista de presentes.',
      'Por se tratar de conteúdo público, essas informações poderão ser visualizadas por visitantes, compartilhadas por terceiros e eventualmente indexadas por mecanismos de busca.',
      'A chave Pix não aparece no perfil público. Somente uma chave aleatória autorizada pode receber novas contribuições reais. Quem tiver acesso ao código poderá extrair e compartilhar a chave, o nome e a cidade do recebedor. A chave aleatória não garante anonimato.',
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
      'Informações poderão ser disponibilizadas a autoridades competentes quando houver obrigação legal ou outra hipótese legal aplicável.',
      'A Celevari não comercializa dados pessoais de seus usuários.',
    ],
  },
  {
    titulo: '8. Processamento de pagamentos',
    paragrafos: [
      'No Pix direto, a Celevari gera o código com os dados de recebimento autorizados pelo formando. O pagamento ocorre na instituição financeira do contribuinte, sem custódia de recursos pela Celevari.',
      'A chave Pix, nome e cidade do titular são incorporados ao código de pagamento. O contribuinte e sua instituição financeira podem ter acesso a esses dados.',
      'A Celevari armazena registros das contribuições, incluindo valores, identificadores, declarações de pagamento, referências bancárias e decisões administrativas, conforme aplicável.',
      'O contribuinte poderá informar que realizou uma transferência, sem que essa declaração constitua confirmação bancária. A confirmação administrativa dependerá de informações suficientes e confiáveis, obtidas de maneira lícita e autorizada.',
      'A Celevari não consulta automaticamente extratos bancários nem verifica automaticamente a titularidade das chaves Pix nesta modalidade.',
      'O envio de comprovantes será opcional no novo fluxo de contribuições protegidas pelos mecanismos de integridade da plataforma. Registros legados poderão exigir procedimentos específicos de comprovação.',
      'Os arquivos recebidos serão armazenados de maneira privada, com acesso restrito às pessoas autorizadas para análise. Os formandos não terão acesso aos arquivos de comprovantes por meio de seus painéis de consulta financeira.',
      'Os comprovantes serão tratados para análise das contribuições, prevenção de fraudes, segurança e exercício regular de direitos, conforme as bases legais aplicáveis.',
      'A Celevari utiliza mecanismos criptográficos e registros de auditoria destinados a identificar alterações indevidas, prevenir duplicidades e preservar a integridade das informações transacionais. Esses mecanismos não comprovam a liquidação bancária de uma transferência.',
      'Os registros de auditoria poderão conter identificadores, datas, referências de operações, decisões administrativas e informações necessárias à investigação de irregularidades.',
      'A Celevari não solicita senhas, códigos de autenticação ou credenciais de acesso às contas bancárias dos usuários.',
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
      'Os períodos de conservação deverão considerar a natureza dos dados, as necessidades operacionais, as obrigações legais e os direitos dos titulares.',
      'Comprovantes, referências bancárias, registros de contribuições e decisões administrativas não deverão ser conservados indefinidamente sem fundamento legítimo.',
      'Os registros históricos de aceitação dos documentos legais poderão ser preservados para comprovação das condições aplicáveis às operações anteriores.',
      'Quando não houver fundamento legítimo para a continuidade do tratamento, os dados deverão ser eliminados ou anonimizados, conforme aplicável.',
    ],
  },
  {
    titulo: '11. Segurança das informações',
    paragrafos: [
      'A Celevari adota medidas técnicas e organizacionais destinadas à proteção dos dados pessoais contra acessos não autorizados, alterações indevidas, perdas e divulgações inadequadas.',
      'Essas medidas poderão incluir autenticação multifator, controle de permissões, isolamento de informações entre contas, proteção das comunicações, armazenamento privado de documentos, restrição de operações administrativas, verificação criptográfica da integridade de registros, prevenção de duplicidades, proteção contra solicitações abusivas e registros de auditoria.',
      'O acesso às informações financeiras deverá observar as atribuições e necessidades de cada usuário autorizado.',
      'Embora sejam adotadas medidas de proteção, nenhum sistema tecnológico está completamente livre de riscos.',
      'Eventuais incidentes de segurança serão avaliados e tratados conforme as obrigações previstas na legislação aplicável, incluindo a comunicação à ANPD e aos titulares quando legalmente exigida.',
    ],
  },
  {
    titulo: '12. Direitos dos titulares',
    paragrafos: [
      'Nos termos da LGPD, os titulares poderão solicitar a confirmação da existência de tratamento, acesso aos dados pessoais e correção de informações incompletas, inexatas ou desatualizadas.',
      'Também poderão solicitar anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a legislação.',
      'Outros direitos incluem a portabilidade, informações sobre compartilhamento, informações sobre a possibilidade de não fornecer consentimento e suas consequências quando aplicável, revogação do consentimento, oposição ao tratamento nas hipóteses legais e revisão de decisões exclusivamente automatizadas, quando aplicáveis.',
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
      'O cadastro como formando e a realização de contribuições são destinados exclusivamente a pessoas com idade igual ou superior a 18 anos.',
      'Caso seja identificado tratamento de dados de crianças ou adolescentes, a Celevari avaliará as medidas necessárias considerando seu melhor interesse e as exigências legais aplicáveis.',
    ],
  },
  {
    titulo: '16. Comunicações por e-mail',
    paragrafos: [
      'A Celevari poderá enviar comunicações relacionadas à autenticação, segurança da conta, atendimento, operações financeiras, análise de contribuições e funcionamento dos serviços.',
      'Essas comunicações possuem finalidade operacional e não constituem campanhas promocionais.',
      'Nesta fase, não serão enviados e-mails de marketing aos usuários.',
    ],
  },
  {
    titulo: '17. Atualizações desta política',
    paragrafos: [
      'Esta Política de Privacidade poderá ser atualizada para refletir mudanças legais, tecnológicas, operacionais ou comerciais.',
      'Alterações relevantes serão comunicadas pelos meios adequados, observando os direitos dos titulares e a necessidade de novo consentimento quando aplicável.',
      'Os registros de aceitação e ciência das versões anteriores serão preservados quando houver fundamento legal para sua conservação.',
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

export default function PoliticaDePrivacidade() {
  return (
    <PaginaInstitucional
      categoria="Informações legais"
      titulo="Política de Privacidade"
      descricao="Conheça como a Celevari trata e protege seus dados pessoais."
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
            Saiba quais dados aparecem no site, no código Pix e nos registros de contribuição.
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
            </section>
          ))}
        </div>

        <div className="mt-12 rounded-2xl bg-[#181818] px-6 py-10 text-center md:px-12">
          <span className="text-xs uppercase tracking-[0.25em] text-[#c5a46d]">
            Privacidade e transparência
          </span>

          <h2 className="mt-4 font-serif text-3xl text-white">
            Seus dados, seus direitos.
          </h2>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-neutral-400">
            Entre em contato para esclarecer dúvidas
            sobre privacidade ou solicitar o exercício
            dos seus direitos como titular de dados.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              to="/contato"
              className="inline-flex rounded-lg bg-[#c5a46d] px-7 py-3 text-sm font-semibold text-[#181818] transition hover:bg-[#d5b781]"
            >
              Fale conosco
            </Link>

            <Link
              to="/termos-de-uso"
              className="inline-flex rounded-lg border border-[#c5a46d]/40 px-7 py-3 text-sm font-medium text-[#c5a46d] transition hover:bg-white/5"
            >
              Termos de Uso
            </Link>
          </div>
        </div>

      </div>
    </PaginaInstitucional>
  )
}
export const categoriasChangelog = ["Novidades","Melhorias","Correções","Segurança","Infraestrutura"] as const

export type CategoriaChangelog = (typeof categoriasChangelog)[number]

export interface MudancaChangelog {
  category: CategoriaChangelog
  title: string
  description: string
}

export interface GrupoChangelog {
  date: string
  version?: string
  items: MudancaChangelog[]
}

// Datas no horário de Brasília. Acrescente as novas mudanças no topo,
// agrupando por data de publicação e descrevendo apenas alterações entregues.
export const historicoChangelog: readonly GrupoChangelog[] = [
  {
    date: '2026-12-27',
    items: [
      { category: 'Melhorias', title: 'Mais tipos de chave Pix', description: 'O formando pode autorizar chave CPF, CNPJ, telefone, e-mail ou aleatória; os avisos de privacidade e os documentos foram atualizados.' },
      { category: 'Correções', title: 'Orientação para autorização de chave Pix', description: 'A área de recebimentos explica a exigência de chave aleatória para o Pix em produção e orienta como resolver falhas de autorização.' },
      { category: 'Melhorias', title: 'Avisos de manutenção por e-mail', description: 'Ao iniciar uma manutenção, a administração registra avisos para os formandos, acompanha o processamento e pode reenviar rejeições confirmadas.' },
    ],
  },
  {
    date: '2026-12-26',
    items: [
      { category: 'Segurança', title: 'Proteção no envio de comprovantes Pix', description: 'Limites de tentativas no servidor, validação estrutural de arquivos, reenvio idempotente e manutenção do acesso privado e da aprovação administrativa.' },
      { category: 'Correções', title: 'Recuperação de contribuições Pix', description: 'Acompanhamento do comprovante mesmo após o fim da exibição do QR, recuperação por código privado e reenvio após rejeição. O QR não é reexibido quando já há comprovante.' },
      { category: 'Melhorias', title: 'Conferência administrativa de pagamentos', description: 'A central apresenta o TXID, o recebedor com chave mascarada e a decisão registrada. O formando recebe avisos apenas de seus recebimentos aprovados.' },
    ],
  },
  {
    date: '2026-12-22',
    items: [
      { category: 'Novidades', title: 'Novo fluxo Pix direto', description: 'Envio privado de comprovantes, central administrativa de pagamentos e histórico de consulta para formandos. As antigas funções de confirmação pelo formando foram bloqueadas no banco. A validação funcional completa permanece pendente.' },
      { category: 'Segurança', title: 'Bloqueio de uploads diretos', description: 'Os buckets de formandos, presentes e galeria rejeitam novos uploads e substituições diretas pelo navegador. As imagens devem passar pelas funções do servidor, sem alterar as permissões de leitura e exclusão.' },
      { category: 'Segurança', title: 'Envio de imagens pelo servidor', description: 'As fotos dos formandos, dos presentes e da galeria são enviadas por uma função autenticada que verifica permissões, tamanho e assinatura do formato. As regras de acesso e exclusão das imagens existentes são preservadas.' },
    ],
  },
  {
    date: '2026-12-21',
    items: [
      { category: 'Segurança', title: 'Proteção reforçada das APIs', description: 'A geração de convites exige autenticação administrativa em duas etapas. As solicitações de validação de convites e notificações têm limites de tamanho e tratamento de dados inválidos no servidor.' },
      { category: 'Segurança', title: 'Proteção contra abuso do cadastro', description: 'Novas verificações no servidor limitam solicitações excessivas de cadastro e preservam a validação de segurança e a privacidade do e-mail.' },
      { category: 'Segurança', title: 'Permissões internas reforçadas', description: 'A execução de funções auxiliares foi restringida sem alterar a consulta pública de formandos e presentes.' },
      { category: 'Segurança', title: 'Verificação em duas etapas administrativa', description: 'A área administrativa exige configuração e verificação do autenticador. Alterações de fotos dos formandos também exigem uma sessão administrativa verificada diretamente no banco.' },
      { category: 'Melhorias', title: 'Atalho de conta mais compacto', description: 'O cabeçalho exibe apenas o ícone de usuário em todas as larguras, mantendo as rotas, o rótulo acessível e a identificação ao passar o mouse.' },
      { category: 'Novidades', title: 'Central de notificações', description: 'O sino do cabeçalho e dos painéis reúne novidades, manutenção e avisos da própria conta. Permite filtrar e marcar avisos como lidos neste navegador; o cabeçalho público agrupa tema, sino e conta.' },
      { category: 'Melhorias', title: 'Notificações flutuantes', description: 'Confirmações de ações nos painéis e de cópia de links aparecem em avisos temporários discretos, com fechamento manual, suporte aos dois temas e movimento reduzido. Alertas críticos permanecem nas respectivas telas.' },
      { category: 'Melhorias', title: 'Menu de perfil nos painéis', description: 'A área administrativa e a do formando mostram nome, avatar ou iniciais e identificação da conta no rodapé do menu lateral. Segurança, acesso ao site e saída ficam agrupados em um menu responsivo, inclusive com a navegação recolhida.' },
      { category: 'Correções', title: 'Hover e cursor dos controles', description: 'Botões e links interativos recebem cursor consistente; os estados de hover respeitam o tema e os controles desativados. Os estilos dos recebimentos Pix ficam isolados do modal público.' },
      { category: 'Melhorias', title: 'Recebimentos Pix mais organizados', description: 'O painel do formando apresenta ambiente, autorização da chave, valores, identificadores e estados em um histórico compacto e responsivo. A conferência manual é exibida junto ao recebimento, mantendo os valores fixos e as proteções existentes.' },
      { category: 'Melhorias', title: 'Novo monograma da Celevari', description: 'A identidade visual recebe o monograma C no site, nos painéis, nas telas de acesso e no favicon, mantendo as cores e a tipografia da marca.' },
      { category: 'Correções', title: 'Contornos de foco dos formulários', description: 'Campos de pesquisa e formulário exibem um único contorno discreto na borda ao receber foco, sem anéis sobrepostos, preservando a navegação pelo teclado e os indicadores de erro.' },
      { category: 'Melhorias', title: 'Rolagem minimalista', description: 'Barras de rolagem mais finas e neutras, sem destaque dourado, com trilho transparente e tons discretos em ambos os temas.' },
      { category: 'Melhorias', title: 'Barras de rolagem discretas', description: 'A navegação no desktop utiliza barras de rolagem finas, com cores adaptadas aos temas claro e escuro, inclusive nos painéis, listas e modais. Dispositivos de toque e modos de alto contraste mantêm os controles nativos.' },
      { category: 'Segurança', title: 'Confirmação assistida de Pix', description: 'O formando confere o crédito bancário e confirma o registro sem digitar valor ou TXID. O banco protege os dados originais, impede duplicidade do registro e conserva o histórico. Intenções encerram a exibição após 48 horas; a administração pode cancelar registros contestados sem movimentar dinheiro.' },
      { category: 'Melhorias', title: 'Redimensionamento do menu lateral', description: 'Arraste a borda direita do menu nos painéis para ajustar a largura, recolher ou expandir. A largura escolhida é salva no navegador e o controle também funciona pelo teclado.' },
      { category: 'Melhorias', title: 'Menu lateral recolhível', description: 'Os painéis administrativo e do formando permitem alternar entre navegação completa e compacta no desktop, com transições suaves e preferência salva no navegador. O menu móvel também ganhou animações de abertura e fechamento.' },
      { category: 'Novidades', title: 'Modelos e agendamento de comunicados', description: 'O painel administrativo permite salvar e reutilizar modelos de e-mail, agendar ou cancelar envios e acompanhar eventos de entrega após a ativação da integração com o Resend.' },
      { category: 'Novidades', title: 'Notificações aos formandos', description: 'O painel administrativo permite selecionar formandos com e-mail confirmado, escrever comunicados, revisar o envio individual e consultar o histórico. O recurso exige verificação em duas etapas e possui limites de envio.' },
      { category: 'Infraestrutura', title: 'E-mail profissional Celevari', description: 'Canal de suporte atualizado para suporte@celevari.com.br em todo o site, incluindo documentos legais e recuperação de acesso. Os e-mails automáticos de autenticação usam notificacoes@celevari.com.br, com domínio verificado no Resend.' },
      { category: 'Melhorias', title: 'Colagem do código de segurança', description: 'A autenticação em duas etapas permite colar os seis dígitos de uma vez, com botão dedicado, suporte à colagem nativa e verificação automática já existente.' },
      { category: 'Infraestrutura', title: 'Domínio oficial e indexação', description: 'Documentação e links de atendimento atualizados para celevari.com.br, com sitemap público e metadados de indexação por rota.' }]
  },
  {
    "date": "2026-12-20",
    "items": [
      {
        "category": "Correções",
        "title": "Recuperação de cadastros incompletos",
        "description": "Reservas de cadastro sem vínculo podem ser reutilizadas após um intervalo de segurança. A unicidade dos e-mails, a confirmação de identidade e a aprovação administrativa permanecem obrigatórias."
      },
      {
        "category": "Infraestrutura",
        "title": "Preparação para o domínio próprio",
        "description": "A aplicação passa a aceitar o domínio celevari.com.br nas integrações do cadastro, atendimento e Pix, mantendo o endereço anterior durante a transição."
      },
      {
        "category": "Melhorias",
        "title": "Criação de conta com visual unificado",
        "description": "Cadastro e acompanhamento da aprovação adotam o layout compacto do login, com navegação superior, campos responsivos e suporte aos temas claro e escuro. Confirmação de e-mail, consentimento e verificação de segurança foram preservados."
      },
      {
        "category": "Melhorias",
        "title": "Nova experiência de login",
        "description": "Tela de entrada redesenhada com layout compacto e responsivo, formulário integrado e navegação superior. Evita rolagem vertical desnecessária e mantém acesso ao Google, recuperação de senha e temas claro e escuro."
      },
      {
        "category": "Melhorias",
        "title": "Animações e transições mais consistentes",
        "description": "Integração das melhorias de movimento nas páginas públicas e nos painéis, com indicadores numéricos animados na primeira carga, estados de carregamento e transições de diálogo. As animações respeitam a preferência de movimento reduzido."
      },
      {
        "category": "Correções",
        "title": "Junções dos indicadores de atendimento",
        "description": "A grade de atendimento no celular mantém apenas os cantos externos arredondados, eliminando espaços nas divisórias internas."
      },
      {
        "category": "Melhorias",
        "title": "Cantos e indicadores mais consistentes",
        "description": "Padronização visual das bordas, correção das superfícies dos indicadores e do código de autenticação no tema claro. A central de atendimento ganha indicadores agrupados no celular e uma lista recolhível por padrão."
      },
      {
        "category": "Melhorias",
        "title": "Horário previsto de término da manutenção",
        "description": "O aviso exibe o horário de término no fuso de Brasília, incluindo a data quando necessário, em vez de uma contagem regressiva."
      },
      {
        "category": "Melhorias",
        "title": "Contagem regressiva de manutenção com segundos",
        "description": "Restaurado o formato de horas, minutos e segundos no aviso de manutenção."
      },
      {
        "category": "Melhorias",
        "title": "Contagem regressiva de manutenção simplificada",
        "description": "O aviso de manutenção exibe a previsão restante em horas e minutos, sem segundos."
      },
      {
        "category": "Melhorias",
        "title": "Pagamento Pix em janela sobreposta",
        "description": "O QR Code e o Pix Copia e Cola ficam em um modal responsivo, acima da página, com fechamento e reabertura sem gerar outro código."
      },
      {
        "category": "Novidades",
        "title": "Aviso de manutenção",
        "description": "O administrador pode publicar, atualizar e encerrar um aviso acima do cabeçalho público, com mensagem personalizável e contagem regressiva até o horário previsto de término."
      },
      {
        "category": "Melhorias",
        "title": "Ajuste da foto de perfil no cadastro",
        "description": "O cadastro por convite permite recortar, ampliar e reposicionar a fotografia antes do envio, com prévia do enquadramento."
      },
      {
        "category": "Melhorias",
        "title": "Preenchimento inteligente da chave Pix",
        "description": "Seleção visual do tipo de chave, pontuação automática de CPF, CNPJ, telefone e chave aleatória, validação de formato e remoção do campo de cidade. A cidade técnica da operação é Salvador."
      },
      {
        "category": "Melhorias",
        "title": "Menu lateral mais compacto",
        "description": "Navegação administrativa e do formando reorganizada, com melhor espaçamento, destaque da seção atual, menu móvel e suporte aos dois temas."
      },
      {
        "category": "Correções",
        "title": "Navegação a partir do rodapé",
        "description": "Novas páginas começam no topo ao navegar pelos links internos, sem carregar a posição da página anterior."
      },
      {
        "category": "Correções",
        "title": "Confirmação de senha simplificada",
        "description": "Depois de cadastrar a senha, a tela apresenta somente a confirmação e as instruções para continuar, sem repetir o conteúdo do formulário."
      },
      {
        "category": "Novidades",
        "title": "Changelog da Celevari",
        "description": "Nova página pública para acompanhar novidades, melhorias, correções e mudanças de segurança em ordem cronológica."
      },
      {
        "category": "Correções",
        "title": "Reinicialização segura do formulário",
        "description": "O formulário de cadastro passa a reiniciar seu estado ao trocar de conta, sem reutilizar os dados da inscrição anterior."
      }
    ]
  },
  {
    "date": "2026-12-19",
    "version": "1.0",
    "items": [
      {
        "category": "Novidades",
        "title": "Cadastro direto de formandos",
        "description": "Agora é possível solicitar uma conta pelo site, com confirmação de e-mail e aprovação administrativa antes do acesso ao painel. Convites individuais continuam disponíveis."
      },
      {
        "category": "Correções",
        "title": "Arquivamento seguro de formandos",
        "description": "A administração pode arquivar perfis e preservar o histórico de contribuições, sem perder informações financeiras."
      },
      {
        "category": "Melhorias",
        "title": "Tema claro e escuro",
        "description": "O tema claro passa a ser o padrão, com preferência salva, alternância animada e respeito à configuração de redução de movimento."
      },
      {
        "category": "Melhorias",
        "title": "Painéis mais leves no celular",
        "description": "Navegação compacta, resumo de métricas, atalhos e melhor organização de links, formandos, atendimentos, presentes e Pix em telas pequenas."
      },
      {
        "category": "Novidades",
        "title": "Turma e galeria administráveis",
        "description": "A área administrativa passa a permitir a atualização do conteúdo da turma e da galeria de fotos."
      },
      {
        "category": "Melhorias",
        "title": "Contribuições via Pix direto",
        "description": "Fluxo de contribuição e confirmação de recebimentos simplificado, com limites de valor e orientações mais claras."
      },
      {
        "category": "Correções",
        "title": "Aceite dos documentos atualizado",
        "description": "Ajustes de compatibilidade entre a versão vigente dos documentos e os fluxos de cadastro e Pix."
      },
      {
        "category": "Segurança",
        "title": "Proteções de cadastro e documentos",
        "description": "Reforço das verificações do cadastro, aceite dos termos e proteção das páginas e comunicações."
      },
      {
        "category": "Infraestrutura",
        "title": "Publicação e verificações de versão",
        "description": "Validação de build e análise de código automatizadas, versionamento das migrações e melhorias nos cabeçalhos de proteção."
      }
    ]
  },
  {
    "date": "2026-12-17",
    "items": [
      {
        "category": "Melhorias",
        "title": "Novo painel administrativo",
        "description": "Interface modernizada, com organização de indicadores, navegação e gestão de cadastros mais clara."
      },
      {
        "category": "Segurança",
        "title": "Privacidade do Pix direto",
        "description": "Reforço nas permissões e no isolamento de informações associadas aos recebimentos."
      }
    ]
  },
  {
    "date": "2026-12-15",
    "items": [
      {
        "category": "Novidades",
        "title": "Universo Celevari",
        "description": "Nova experiência na página inicial, com navegação simplificada e apresentação visual renovada."
      },
      {
        "category": "Melhorias",
        "title": "Carregamento otimizado",
        "description": "Carregamento sob demanda de páginas e otimização dos recursos para tornar a navegação mais leve."
      }
    ]
  },
  {
    "date": "2026-12-14",
    "items": [
      {
        "category": "Novidades",
        "title": "Login unificado",
        "description": "Administradores e formandos passam a acessar suas respectivas áreas por uma única página de login."
      },
      {
        "category": "Melhorias",
        "title": "Experiência de autenticação",
        "description": "Interface de verificação em duas etapas aprimorada, com melhor feedback e animações."
      },
      {
        "category": "Melhorias",
        "title": "Identidade visual e navegação",
        "description": "Textos e apresentação da página inicial refinados, botão acessível de voltar ao topo e melhorias no painel administrativo."
      },
      {
        "category": "Segurança",
        "title": "Separação de informações públicas e privadas",
        "description": "Aprimoramento da consulta aos perfis de formandos, limitando a exposição de informações privadas."
      },
      {
        "category": "Correções",
        "title": "Redirecionamentos de acesso",
        "description": "Ajustes no domínio, sincronização dos serviços de cadastro e redirecionamentos de autenticação."
      },
      {
        "category": "Infraestrutura",
        "title": "Documentação técnica",
        "description": "Reorganização da documentação do projeto e da arquitetura."
      }
    ]
  },
  {
    "date": "2026-12-13",
    "items": [
      {
        "category": "Novidades",
        "title": "Páginas institucionais e atendimento",
        "description": "Páginas Sobre, Como funciona, Contato e documentos legais, além da central de atendimento administrativo."
      },
      {
        "category": "Melhorias",
        "title": "Acesso à conta e menu mobile",
        "description": "Navegação adaptada à situação da conta e melhorias no acesso pelo celular."
      }
    ]
  },
  {
    "date": "2026-12-12",
    "items": [
      {
        "category": "Novidades",
        "title": "Recuperação de senha",
        "description": "Fluxo de recuperação e redefinição de senha integrado à autenticação."
      },
      {
        "category": "Segurança",
        "title": "Reforço de autenticação",
        "description": "Aprimoramento dos controles de entrada e recuperação de contas."
      }
    ]
  },
  {
    "date": "2026-12-11",
    "items": [
      {
        "category": "Novidades",
        "title": "Entrar com Google",
        "description": "Integração da autenticação com Google e atualização dos controles de acesso às áreas privadas."
      }
    ]
  },
  {
    "date": "2026-12-10",
    "items": [
      {
        "category": "Infraestrutura",
        "title": "Conciliação financeira",
        "description": "Estrutura de registro e acompanhamento de pagamentos Pix da integração inicial."
      }
    ]
  },
  {
    "date": "2026-12-08",
    "items": [
      {
        "category": "Novidades",
        "title": "Metas para presentes",
        "description": "Inclusão de metas de arrecadação e cálculo de valores na integração financeira original."
      }
    ]
  },
  {
    "date": "2026-12-07",
    "items": [
      {
        "category": "Novidades",
        "title": "Área individual do formando",
        "description": "Login individual, painel próprio e acesso protegido à gestão de presentes."
      },
      {
        "category": "Novidades",
        "title": "Cadastro por convite",
        "description": "Fluxo de cadastro individual integrado à autenticação e à definição de senha."
      },
      {
        "category": "Infraestrutura",
        "title": "Integração financeira inicial",
        "description": "Preparação e integração de pagamentos Pix com Mercado Pago e testes administrativos. Essa integração antecedeu o Pix direto."
      }
    ]
  },
  {
    "date": "2026-12-05",
    "items": [
      {
        "category": "Correções",
        "title": "Navegação na hospedagem",
        "description": "Configuração das rotas para permitir acesso direto às páginas e atualização do navegador."
      },
      {
        "category": "Infraestrutura",
        "title": "Preparação de pagamentos",
        "description": "Estrutura inicial para integração das contribuições financeiras."
      }
    ]
  },
  {
    "date": "2026-12-04",
    "items": [
      {
        "category": "Novidades",
        "title": "Primeira versão em desenvolvimento",
        "description": "Fundação da plataforma, páginas de formatura, painel administrativo, gestão de formandos, links de cadastro e integração com Supabase."
      }
    ]
  }
]

# Inventário técnico de armazenamento no navegador — 02/01/2027

Auditoria do código da aplicação: 166 módulos JavaScript/TypeScript em src, index.html, package.json, vercel.json e geração de HTML SEO. Não é captura de cookies HTTP emitidos por terceiros em execução.

| Área | Mecanismo | Classificação nesta versão |
| --- | --- | --- |
| Supabase Auth | armazenamento da sessão e fluxo de autenticação | essencial |
| Login, Pix, recuperação de carregamento | sessionStorage, chaves específicas à operação | essencial; duração da sessão da aba |
| Avisos e notificações lidas | localStorage, prefixo celevari.central.lidas.v1: | funcional solicitado pelo usuário, não rastreamento |
| ThemeToggle e index.html | localStorage, celevari.tema | personalização opcional |
| Painel | localStorage, celevari.painel.menu-recolhido e celevari.painel.menu-largura | personalização opcional |
| Preferência de privacidade | localStorage, celevari.privacidade.v1; versão, booleano e timestamp | essencial para lembrar a escolha por até 180 dias |
| Cloudflare Turnstile | script de prevenção de abuso em cadastro, contato e operação Pix | segurança essencial; sujeito à política do provedor |
| Vercel, Google OAuth e Mercado Pago | infraestrutura/serviços de terceiros | tratamento técnico conforme serviço; não capturado nesta auditoria |

Não foram identificadas integrações de rastreamento publicitário, pixels de acompanhamento de navegação ou SDK de analytics no código examinado. Não se cria uma categoria habilitável para ferramentas inexistentes. Se uma integração opcional for adicionada futuramente, deve ter finalidade explícita, controle de consentimento antes da execução, inventário e versionamento próprio.

A escolha é local ao navegador, não transmitida ao servidor. Recusar ou deixar expirar impede leitura e gravação das três chaves de personalização; revogar limpa somente essas chaves. Ajustes continuam possíveis em memória. Nenhuma migração Supabase e nenhum novo aceite contratual. O aviso operacional de privacidade detalha o comportamento mantendo as versões legais existentes.

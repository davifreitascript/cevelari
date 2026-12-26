# Validação das prioridades Pix — 26/12/2026
Base publicada 6bea4ec. A branch feat/pix2-integridade foi consultada, mas não integrada:
o fluxo opcional e o aceite 1.4 não estão implantados. Mantém-se a revisão administrativa
com comprovante obrigatório, os registros existentes e a versão legal publicada.
As sete migrações históricas recuperadas dessa branch já constam no histórico remoto e **não devem ser reaplicadas**.
## Correções
- Limite atômico global de 120 solicitações/minuto (inclusive tokens inválidos) e 8 tentativas/hora
  por contribuição validada; limpeza por cron. Não se usa IP informado pelo cliente como identidade.
- Comprovante independente da exibição do QR. Pendente/aprovado/rejeitado nunca reexibe o QR.
  Rejeição admite novo arquivo. Consulta por código privado guardado pelo convidado; não colocar o
  código em URL, logs ou compartilhar. QR fica oculto ao recuperar por código para evitar duplicidade.
- Caminho determinístico pelo SHA-256 e upload sem sobrescrita. Reutilização somente se o hash dos bytes
  existentes coincidir. Não se exclui objeto quando a resposta da RPC é ambígua. Um arquivo já rejeitado
  não pode ser reenviado byte a byte; encaminhar novo arquivo ou suporte.
- Revalidação de token/status/revisão, vínculo do objeto, formato e limite no banco. Triagem estrutural de
  PDF/JPEG/PNG, sem promessa de antivírus. A área administrativa baixa o arquivo como anexo e deve
  verificar o crédito bancário por canal confiável. Sem integração bancária, o comprovante não prova liquidação.
- Lista administrativa inclui TXID, recebedor mascarado e decisão; notificações do formando são limitadas
  a seus próprios recebimentos aprovados. Histórico antigo não é apresentado como aprovado pelo administrador.
## Evidências de testes
- 67 testes Node (inclui HTTP simulado com Request/Response real); lint e build.
- Motor PostgreSQL descartável executou migrações e cinco grupos de testes SQL:
  recuperação após 48h, upload idempotente, rejeição/reenvio, MFA e isolamento entre dois formandos,
  referência bancária duplicada, valor original imutável na aprovação, limite e revogação legada.
  Auth, persistência dos bytes no Storage e agendamento Cron são fixtures, não serviços reais.
- Produção: duas verificações SQL somente leitura com roles e claims simulados sobre sessão existente;
  usuário formando não acessa fila/decisão/notificações ou objetos do comprovante, sessão falsa e
  AAL1 rejeitadas, admin AAL2 autorizado, histórico próprio e token incorreto bloqueado.
  Há somente um formando vinculado no projeto real; cenário de dois formandos coberto na fixture.
- Antes da alteração: 8 contribuições, 1 comprovante, 0 objetos órfãos, 0 hashes de recuperação duplicados.
## Repetição
```sh
node --test tests/*.test.mjs
npm run lint
npm run build
# Motor WASM descartável, sem Docker, banco externo ou dados reais.
npm install --prefix /tmp/celevari-pgtest --no-save --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.6.4
PGLITE_MODULE=/tmp/celevari-pgtest/node_modules/@electric-sql/pglite/dist/index.js node tests/sql/pix-comprovantes.integration.mjs
```
## Homologação autenticada — 26/12/2026
- Projeto temporário gratuito separado, região São Paulo; somente dados fictícios e esquema do fluxo Pix.
- Auth real: administrador e dois formandos, login AAL1 e verificação TOTP AAL2; RPCs protegidas recusam AAL1.
- HTTP real: token incorreto recusado, consulta de valor original, PNG/JPEG/PDF, MIME/conteúdo inválido, repetição idempotente, rejeição/reenvio, QR oculto, decisão exclusiva, download privado, uploads diretos bloqueados e aviso ao admin.
- Histórico e notificações isolados entre dois formandos; referência bancária repetida bloqueada, aprovação única, RPCs antigas bloqueadas e oito tentativas por contribuição com resposta 429 na nona.
- Criação sem Turnstile foi recusada; desafio positivo, teste visual autenticado do frontend e concorrência HTTP simultânea não foram exercitados nesta etapa. A fixture SQL cobriu expiração e regras de integridade. Nenhum pagamento real.
- Produção: migração registrada como 20261226210019; 8 contribuições e 1 comprovante preservados, job de limpeza ativo e ACLs legadas bloqueadas; funções atualizadas para versões 2 e 11.
## Critérios de publicação e contingência
Validação e acompanhamento da publicação:
1. Em ambiente autorizado e isolado, aplicar apenas nova migração, verificar cron, RLS, ACLs e advisors.
2. Implantar as Edge Functions enviar-comprovante-pix e pix-direto com seus arquivos dependentes.
   Conferir compatibilidade temporária com cliente anterior (consulta continua com o mesmo status base,
   upload legado aceita caminho UUID), atualizar frontend e verificar pelo domínio de produção.
3. Exercitar criação via Turnstile, upload real, recarregar, recuperação por código, rejeição, reenvio,
   download privado, aprovação e notificação com dois formandos e administrador em sessões reais.
   Testar concorrência e referência bancária repetida com simulações, nunca pagamento bancário real.
4. Comparar contagens antes/depois; confirmar ausência de órfãos e preservação dos registros. Acompanhar
   erros e verificar Vercel READY no commit correto. Sem staging disponível, não declarar E2E real aprovado.
5. Contingência: preservar objetos e registros, suspender novas gerações pelo controle existente se necessário;
   reverter frontend/Edge apenas após confirmar compatibilidade. Não reativar RPCs antigas.
   Se houver falha ambígua, identificar objetos sem referência por consulta de metadados e verificar com
   suporte antes de remoção pela API Storage. Não apagar automaticamente no banco.

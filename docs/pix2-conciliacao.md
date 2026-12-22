# Pix 2.0 — fase 4: conciliação privada
A migração adiciona seis tabelas em `celevari_private` e um avaliador somente leitura. Não altera nenhuma contribuição, confirmação administrativa, comprovante, RPC pública ou tela.
- Conexões: vinculadas ao formando, versão da chave e referência opaca da conta; começam pendentes. O adaptador futuro precisará comprovar titularidade/conta recebedora e consentimento; nenhuma conexão foi criada.
- Eventos: referência externa única por conexão, hash do conteúdo. Notificações sozinhas não comprovam crédito.
- Créditos: referência E2E única por ambiente, valor em centavos, TXID opcional, evento de consulta e referência da mesma conta. Um segundo provedor deve recuperar a referência existente e revisar diferenças, nunca sobrescrever.
- Devoluções: referência única e evidência histórica. A implementação de ingestão futura deverá consultar a instituição; nenhuma devolução é processada por esta migração.
- Conciliações: observações históricas, não confirmações. O avaliador retorna candidato apenas para crédito exato, único e íntegro com conexão ativa. Pagamentos tardios, sem TXID, valor divergente, devolução, múltiplos créditos, referência usada, legado e consentimento revogado exigem revisão. O estado de aprovação continua intacto.
- Auditoria: inserções e alterações de estado de conexão geram eventos mínimos automaticamente; os cinco ledgers de evidência são append-only. Não armazenar dados bancários brutos, CPF, acessos ou payloads completos. A referência da conta deverá ser um HMAC de um identificador canônico, com chave separada da assinatura de contribuição; não derivar de campos fornecidos por convidados.
- Todas as tabelas têm RLS e nenhuma permissão a anon/authenticated/service_role. A fase 5 deverá usar uma interface backend estreita e autenticada, nunca liberar CRUD irrestrito nas tabelas.

## Validação e ativação
1. Aplicar as fases anteriores e esta migração somente em staging descartável, após replicar o schema base. O histórico do repositório não é baseline completa.
2. Executar `node --test tests/pix2-conciliacao.test.mjs` e `tests/sql/pix2-conciliacao.sql` (rollback; seed fictício obrigatório). O CASE puro foi exercitado com 25 combinações em SELECT read-only (false e null para cada regra, além do caso válido). Isso não valida os triggers, FKs e funções recém-criados no banco real.
3. A fase 5 deve verificar autenticidade das notificações conforme o provedor e buscar o crédito de forma independente, comparar conta/valor/TXID/E2E, serializar e revalidar decisão no momento de finalização. Não tratar candidato ou upload de comprovante como prova bancária automática, não armazenar credenciais nestas tabelas e não confirmar pagamentos com acesso revogado.
4. Habilitar um provedor apenas depois de validar suporte para a conta do formando, APIs, autenticação e consentimento. Sem integração ativa, o sistema existente permanece inalterado.

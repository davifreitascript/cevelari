# Fase 6 — primeiro adaptador opcional: Efí, homologação
## Escolha técnica provisória
A Efí documenta consulta de Pix recebido por E2E e lista de recebimentos com escopo pix.read e mTLS, separando ambientes. Isso permite preparar um adaptador de leitura que não inicia, envia ou devolve dinheiro. Não implica que todos os bancos sejam suportados; a conta recebedora precisa ser Efí e ter API habilitada. Confirmar elegibilidade de pessoa física, condições/tarifas, permissões de terceiros e suporte a pagamentos de QR estático no sandbox diretamente com Efí antes de escolher produção. Inter Empresas, por exemplo, oferece API Pix, mas a exigência de modalidade empresarial é menos adequada aos formandos. Open Finance com consentimento continua alternativa para outros bancos; verificar presença do TXID/E2E nos dados.
## Fontes oficiais consultadas
- https://dev.efipay.com.br/docs/api-pix/credenciais/
- https://dev.efipay.com.br/docs/api-pix/gestao-de-pix/
- https://dev.efipay.com.br/docs/api-pix/webhooks/
## O que foi implementado
- Módulo backend `pix2-efi.ts` implementa BankAdapter do motor. URL exclusivamente https://pix-h.api.efipay.com.br, OAuth client_credentials + mTLS em todas as requisições, sem redirects, timeout e limite de resposta.
- Token exige apenas pix.read. Nenhuma rota de envio, cobrança, webhook configurado ou devolução é chamada. Consulta individual, valida E2E, valor exato, TXID estático e devoluções liquidadas. Se a resposta omitir a chave recebedora, uma lista de Pix com janela de 2 segundos (e TXID se disponível) deve conter uma única correspondência exata com a chave. Se houver paginação adicional, divergência de snapshots ou devolução pendente, falha fechada.
- A impressão HMAC é derivada da chave recebedora retornada pela instituição e comparada com o vínculo privado existente. No piloto é uma vinculação da chave Efí de sandbox, não prova universal de conta ou titularidade. Não reutilizar esse identificador como fingerprint de conta entre bancos. Onboarding futuro deve verificar a titularidade da chave, consentimento, associação com a credencial e versão da chave.
- E2E real do sandbox preservado com prefixo TESTE- no ledger. Nunca truncar TXID de 26–35 caracteres dinâmicos para caber no QR estático; rejeitar até haver suporte separado. O mecanismo não cria pagamento nem marca como pago.
- Não há endpoint público, cron, conexão autorizada, segredo, deploy, confirmação real ou alteração de dados. Testes usam transporte injetado exclusivamente para simulação; runtime mTLS ainda precisa de teste real.
## Próximos passos, sem compartilhar credenciais no chat
1. Criar/usar conta Efí elegível e uma aplicação exclusivamente de homologação com escopo pix.read; gerar certificado P12 e converter para PEM usando instruções oficiais. Não usar certificados ou token de produção.
2. Provisionar client ID, client secret, certificado PEM, chave privada PEM e segredo HMAC de vínculo de 32 bytes apenas em armazenamento de segredos autorizado no ambiente de testes. Não inserir no GitHub, no frontend ou em tabelas públicas. A função CredentialLoader deverá ser implementada para recuperar o conjunto autorizado por ID de conexão. Nenhum segredo foi criado nesta etapa.
3. Em staging isolado, aplicar migrações 1–5, validar os testes SQL, cadastrar vínculo fictício de teste com a chave recebedora verificada e habilitação temporária. Registrar o adaptador em chamador backend restrito. Executar uma consulta real da API para E2E de homologação e verificar resposta e chave. Se sandbox só simular QR dinâmico, não adaptar artificialmente o TXID; documentar limitação e verificar possibilidade de piloto de QR estático com Efí.
4. Só depois de validação de viabilidade e autorização explícita, projetar onboarding seguro, ingestão de notificações, reconsultas, revogação e finalização financeira. O comprovante obrigatório permanece.

## Diagnóstico local sem Supabase
`scripts/pix2-efi-probe.ts` consulta somente homologação e não importa dados nem exibe informações bancárias. Depois de configurar por meio de um armazenamento local seguro (sem colar segredos no chat, shell history ou arquivos versionados), utilizar Deno:
```sh
deno run --allow-env=EFI_SANDBOX_CLIENT_ID,EFI_SANDBOX_CLIENT_SECRET,EFI_SANDBOX_CERT_PEM,EFI_SANDBOX_KEY_PEM,EFI_SANDBOX_BINDING_KEY_HEX,EFI_SANDBOX_EXPECTED_RECEIVER_KEY,EFI_SANDBOX_E2E_ID --allow-net=pix-h.api.efipay.com.br scripts/pix2-efi-probe.ts
```
A chave recebedora esperada e E2E devem vir de um teste autorizado e não de pagamentos reais. O diagnóstico não comprova a titularidade por si só. Sem as credenciais, o teste unitário é apenas simulado.

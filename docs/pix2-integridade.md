# Celevari Pix 2.0 — fase 1–3

## Escopo
- Migrações de produção recuperadas do histórico (7) e fonte de enviar-comprovante-pix recuperada da versão implantada. Não reaplicar as migrações já registradas.
- HMAC-SHA256 no PostgreSQL via pgcrypto; Vault gera e mantém 32 bytes aleatórios, sem segredo no GitHub ou frontend.
- Novas contribuições assinadas atomicamente no INSERT; consulta e UPDATE verificam a assinatura. Registros anteriores são explicitamente classificados como legados, não como comprovados.
- Chave de recuperação única; UUID, TXID e referência bancária únicos existentes, bloqueio transacional de reenvios e proteção de imutabilidade preservados.
- Rotação restrita ao proprietário da função: `select celevari_private.pix2_rotacionar_chave();` em sessão privilegiada autorizada. Não remover versões antigas. O HMAC não é evidência bancária.
- A versão 1 serializa os campos imutáveis numa lista JSONB ordenada com timestamps em microssegundos UTC. Não alterar essa função para assinaturas existentes; uma futura mudança de formato precisa de versão de payload distinta.
- A exibição do QR estático continua por 48h; não significa expiração bancária. Comprovantes continuam obrigatórios pelo fluxo operacional atual.

## Validação e publicação (não autorizadas nesta etapa)
1. Validar histórico e matriz de privilégios em ambiente isolado que replique o schema atualmente implantado; o histórico Git não é uma baseline completa para uma instalação do zero.
2. Checar ausência de hashes de recuperação duplicados e disponibilidade de pgcrypto e Vault. Aplicar somente nova migração após backup/verificação e aprovação; jamais reaplicar as anteriores em produção.
3. Em staging descartável com uma contribuição sem dados pessoais reais, rodar `tests/sql/pix2-integridade.sql` (rollback), testes de concorrência da RPC de criação, testes de upload/admin MFA e consulta legada. Nenhum dado bancário ou chave real é necessário.
4. Rodar `node --test tests/pix2-integridade.test.mjs tests/pix-assistido.test.mjs`; executar lint/build e advisors do Supabase. Validar posteriormente a reconciliação bancária.
5. Só após aprovação explícita, aplicar a migração nova e conferir que o número de registros e comprovantes não mudou. Nenhum deploy de Edge Function é necessário para a assinatura: RPC existente mantém contrato e corpo público da resposta. A fonte recuperada apenas documenta a função já ativa.
6. Se houver problema, interromper novas solicitações por configuração existente, não apagar chaves/assinaturas nem reativar RPCs legadas. Investigar e corrigir por nova migração.

## Limitações
Não há confirmação bancária automática, API Pix ou Open Finance ainda. Base de testes e banco de produção devem permanecer separados. O índice e o snapshot exigem bloqueio temporário de escrita; programar janela de manutenção.

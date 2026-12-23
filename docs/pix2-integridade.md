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

## Auditoria de continuidade — 22/12/2026

- Produção: 27/27 tabelas públicas com RLS ativo. Advisors: 21 tabelas com RLS sem políticas (avaliar intenção), 5 funções SECURITY DEFINER acessíveis por anon e 26 por authenticated; revisar autorização individualmente, sem revogação indiscriminada.
- Histórico remoto: as sete migrações de reforço entre 20261222160050 e 20261222161708 já estão aplicadas. As quatro migrações Pix 2.0 (20261222183106, 20261222184251, 20261222185008, 20261222192129) não constam no histórico remoto consultado.
- MFA administrativo verifica sessão ativa, AAL2 e expiração. A função is_formando_mfa permite AAL1 quando não há fator verificado; a obrigatoriedade universal exige fluxo de inscrição e testes próprios.
- A migração de declaração opcional posterior altera o fluxo descrito acima: declaração não equivale a comprovação bancária. O motor de conciliação permanece restrito a teste.
- Homologação local abandonada por decisão do responsável. Não executar testes de escrita em produção nem contratar infraestrutura. Testes SQL, concorrência, MFA, rotação e integração das quatro migrações permanecem pendentes de revalidação isolada; não considerar resultados anteriores como validação desta revisão.

### Plano de contingência (não executado)
1. Antes de publicar, registrar SHA da versão estável, deployment Vercel, histórico de migrações e disponibilidade de backup recuperável. Sem backup verificável e testes suficientes, não liberar.
2. Em incidente, suspender novas solicitações Pix pelo controle existente, após verificar seu comportamento. Preservar consultas e registros históricos sempre que possível.
3. Reverter frontend para deployment estável somente após conferir compatibilidade com RPCs e Edge Functions instaladas; não presumir que rollback da Vercel reverte o banco.
4. Corrigir banco por migração compensatória revisada; não apagar declarações, contribuições, assinaturas, comprovantes ou versões de chaves. Não reativar RPCs legadas bloqueadas.
5. Conferir contagens, estados, integridade, permissões, MFA e compatibilidade antes de reabrir o fluxo. Registrar incidentes e decisões. Nenhuma execução em produção autorizada nesta etapa.

### Pré-validação criptográfica remota (22/12/2026)
Consultas somente leitura: 8 contribuições existentes, zero hashes nulos e zero grupos duplicados. pgcrypto no schema extensions e supabase_vault no schema vault disponíveis; vault.create_secret presente. Vetor RFC 4231 caso 1 para HMAC-SHA256 aprovado com chave pública de teste. Isso valida a primitiva, não a instalação dos triggers, a geração de segredos ou a rotação integrada. Registros legados não têm assinatura. Nenhuma migração aplicada. A validação de adulteração, rotação e concorrência permanece pendente.

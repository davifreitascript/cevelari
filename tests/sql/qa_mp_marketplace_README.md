# Integração do site — Mercado Pago (homologação)

Esta etapa usa exclusivamente o projeto remoto `celevari-homologacao-temporaria`.
O site de produção mantém o Pix direto. O checkout novo só fica visível quando o build usa a URL de homologação e `VITE_MP_MARKETPLACE_CHECKOUT_TESTE=true`; o servidor exige também `MP_MARKETPLACE_CHECKOUT_TESTE=true`. Não configurar esses controles até a etapa de testes.

1. Aplicar `qa_mp_marketplace_onboarding.sql`, depois `qa_mp_marketplace_checkout.sql`, somente no projeto de homologação.
2. Implantar `mp-marketplace-conta`, `mp-marketplace-oauth-callback` e `mp-marketplace-checkout` (autorização própria nas funções).
3. Adicionar o callback OAuth `https://lutsejvjiinjvzgrjtrw.supabase.co/functions/v1/mp-marketplace-oauth-callback` à aplicação de teste.
4. O painel de recebimentos conecta uma conta fictícia por formando com MFA e aceite. Os tokens permanecem no Vault.
5. Checkout fictício usa a comissão do banco, tentativa persistente e verificação de identidade e Pix; o resultado incerto não dispara nova criação.
6. A página consulta o status de um pagamento registrado diretamente no Mercado Pago. A conciliação em segundo plano, webhook Payments e recuperação de criação incerta ainda precisam ser integrados; não usar este fluxo em produção.
7. Antes da produção: aprovar e versionar novos termos e política, validar split e liquidação, somar os recebimentos aos indicadores e integrar a fila, revisar renovação/revogação OAuth, configurar credenciais e URLs produtivas e homologar o fluxo completo.

As tabelas novas não alteram contribuições existentes. O total e histórico do Pix direto continuam inalterados. Não há agendamento de cobrança nem operação financeira automática nesta etapa.

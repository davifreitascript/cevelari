# Celevari — implantação de produção (29/12/2026)
Implantação aditiva e desativada: não migra tokens ou cobranças fictícias, não altera o Pix direto, não publica 1.6 como vigente. Base e cron são scripts exclusivamente do projeto gspxzzwlpbubbzhxhfpi.
- Webhook LIVE: `https://gspxzzwlpbubbzhxhfpi.supabase.co/functions/v1/mp-marketplace-prod-webhook`, evento Pagamentos. Configurar assinatura do painel de produção em Secret `MP_MARKETPLACE_PROD_WEBHOOK_SECRET`.
- Callback reservado: `https://gspxzzwlpbubbzhxhfpi.supabase.co/functions/v1/mp-marketplace-prod-oauth-callback`. Cadastrar URL adicional (não substituir homologação). Callback não troca códigos nesta versão.
- Secrets OAuth LIVE futuros: `MP_MARKETPLACE_PROD_CLIENT_ID`, `MP_MARKETPLACE_PROD_CLIENT_SECRET`. Não reutilizar secrets de QA.
- Fila/worker aceitam exclusivamente operações LIVE autenticadas, não criam pagamentos, execução periódica. Vendedor fictício é recusado.
- Checkout e OAuth desativados em código e SQL; aceitar/revogar autorização e reservar pagamentos requer migração/release separados. 
- Antes de ativar: validar webhook automático e split de ponta a ponta, vendedor identificado KYC 6 e Pix ativo; OAuth LIVE/PKCE e rotação, elegibilidade comercial, dados reais mínimos do pagador, ledger integrado aos painéis e saldo de metas concorrentes com Pix direto, versão 1.6 final revisada e publicada, logs e suporte. Nenhum teste financeiro foi efetuado neste release.
- Rollback: desligar criação e conexão no servidor e ocultar novas opções; preservar ledger, históricos e conciliação de transações existentes. Não remover tabelas com dados.

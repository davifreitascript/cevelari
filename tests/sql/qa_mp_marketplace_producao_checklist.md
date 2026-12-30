# Mercado Pago Payments — preparação de produção (29/12/2026)

## Estado
- Homologação isolada, Payments split 1:1, Pix fictício. Flags de criação permanecem desligadas.
- Conciliador consulta apenas GET, verifica ambiente, conta, ID, referência, moeda, método, valor, comissão e reembolso antes de atualizar. Notificação apenas acorda fila. Polling recupera criação incerta sem novo POST. 
- 1.6 para Marketplace em homologação, mantendo versão vigente 1.5 e seus aceites. Registro específico para vendedor e contribuição, com comissão exata.

## Portões obrigatórios antes de ativar
1. Configurar em Mercado Pago > webhooks de teste o evento **Pagamentos** e URL `https://lutsejvjiinjvzgrjtrw.supabase.co/functions/v1/mp-marketplace-webhook`. Salvar assinatura secreta exclusivamente no Supabase Edge Functions Secrets (`MP_MARKETPLACE_WEBHOOK_SECRET`); nunca no frontend. Validar evento verdadeiro e cron, sem depender de simulação manual.
2. Confirmar Pix elegível no vendedor fictício e testar ponta a ponta: geração, QR, pagamento, split, conciliação automática, duplicidade, timeout, reembolso, disputa e reconciliação de saldo. Conferir comissão efetiva, tarifa do provedor e disponibilidade do saldo em ambas as contas. Testes financeiros foram postergados; ainda não estão aprovados.
3. Completar adaptação para o projeto de produção (isolado do teste): validar `live_mode=true` e vendedor real, remover compradores e documentos fictícios, configurar credenciais LIVE específicas, PKCE/redirect URI e assinatura de webhook exclusivos. Nunca copiar tokens da homologação. Implementar renovação concorrente de token e recuperação após revogação, monitorar credenciais expiradas e alertas de divergência. 
4. Integrar ledger aos painéis admin/formando e saldo de metas incluindo legado Pix direto, impedir concorrência entre modalidades; prever estornos e divergências sem contabilização dupla. Construir alertas, controle de acesso e trilha de auditoria.
5. Revisão jurídica/comercial com responsável qualificado: identificação real do controlador, condições do provedor, elegibilidade, taxas, reembolso, atendimento, retenção e responsabilidades. Aprovar texto final 1.6, registrar versão e data efetiva, revisar bases legais/fluxos de dados e publicar antes de consentimentos reais. Aceites de teste jamais valem em produção. 
6. Implantar migrações e funções no projeto produtivo com criação desligada; testar permissões, migração, cron, assinatura e leitura. Aprovação explícita antes de habilitar qualquer criação real. Ativação gradual somente para conta elegível.
7. Rollback: desligar criação no servidor primeiro, ocultar opção no frontend; manter consultas, conciliação, históricos e webhook para cobranças existentes. Não apagar dados ou revogar tokens necessários ao acompanhamento. Monitorar erros, filas, divergências e taxas; caso cabo de segurança falhe, manter criação desligada.

Não executar os scripts QA diretamente em produção: possuem guardas, URL e identificadores do ambiente fictício.

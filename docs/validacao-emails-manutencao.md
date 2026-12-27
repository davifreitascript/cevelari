# Avisos de manutenção por e-mail

A mudança de manutenção inativa para ativa cria, na mesma transação, uma campanha e uma entrada para cada formando ativo. Quando há cadastro ativo sem e-mail confirmado, válido e exclusivo, a ativação é recusada para não omitir destinatários silenciosamente. Editar uma manutenção já ativa não cria nova campanha. A manutenção em andamento na publicação não gera envio retroativo.

O processamento é agendado uma vez por minuto e preserva o limite existente de 50 destinatários por 24 horas. Se a cota estiver esgotada, os avisos permanecem pendentes. O resultado é registrado na fila e no histórico de notificações existente, compatível com seu webhook de entregas. Aceitação pelo provedor não garante entrega. O endereço é conferido novamente antes do envio; um cadastro alterado ou inelegível não recebe a mensagem.

Somente uma rejeição definitiva pode ser reenfileirada pelo administrador com MFA, até três tentativas por destinatário, cada uma com identificador de idempotência novo. Não se reenvia automaticamente resultado indeterminado, pois o provedor pode ter aceitado o envio antes da perda de resposta. A central administrativa sinaliza rejeições, resultados incertos, cadastros alterados e interrupção de processamento. A fila e suas mensagens não são acessíveis a usuários pelo navegador.

## Validação

- Testes Node verificam acesso à função, geração de mensagem, aceitação, rejeição, timeout e falhas de registro.
- Em projeto temporário, sem dados de produção, foram testados atomicidade, MFA, exclusão de destinatários inválidos, tentativas, idempotência, cota, histórico e bloqueio de resultado incerto. As alterações de dados de teste em transações foram revertidas.
- O agendador e a Edge Function foram exercitados com destinatários fictícios e transporte simulado; nenhum e-mail foi enviado pelo Resend no teste.
- O acesso autenticado AAL2 e o início de manutenção via HTTP do Supabase foram testados; o navegador visual não foi executado porque o Chromium do ambiente estava indisponível.

## Contingência

Em falha operacional, interrompa o job `processar-emails-manutencao` e investigue os estados no painel. Preserve a fila e o histórico. Não repita automaticamente avisos indeterminados; consulte primeiro o provedor. Desativar o job ou restaurar o frontend não cancela mensagens já aceitas.

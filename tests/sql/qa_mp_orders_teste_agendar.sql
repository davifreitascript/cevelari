-- Executar exclusivamente no projeto de testes isolado. Não aplicar à produção.
select cron.schedule('mp-orders-teste-recuperar-fila', '* * * * *', 'select mp_orders_teste.disparar_processador_agendado()');

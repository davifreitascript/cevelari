begin;
select cron.schedule('mp-marketplace-conciliar-producao','* * * * *',$$select mp_marketplace.disparar_conciliacao()$$);
commit;

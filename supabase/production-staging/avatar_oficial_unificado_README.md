# Avatar oficial — ordem de entrega (não aplicar sem autorização)
1. Conferir as versões de `moderacao_preventiva.sql`, `moderadores.sql` e perfis já em produção. Validar a migration em projeto isolado equivalente e testar cadastro Google real, MFA e moderação.
2. Aplicar `avatar_oficial_unificado.sql` em transação; publicar a Edge Function `upload-imagem-seguro` atualizada; depois promover o frontend.
3. Novas contas Google: captura exclusiva no INSERT de auth.users, reserva consumida somente no primeiro perfil de formando/equipe elegível com MFA. Contas anteriores não são importadas retroativamente; visitantes sem perfil oficial permanecem com ícone neutro. Fotos antigas em Storage são mantidas, novas imagens nunca consultam Google no navegador. A aprovação existente promove apenas o avatar inicial, se não houver outra foto/solicitação.
4. Uma falha de rede, formato incompatível ou rejeição encerra a tentativa inicial; o usuário pode enviar uma imagem manualmente. Não há sincronização posterior com Google. A URL de origem é apagada na reserva; permanece na tabela privada enquanto não houver perfil elegível.
5. Rollback: reverter frontend e Edge Function à versão anterior; depois remover apenas os dois triggers, as seis funções e a tabela de elegibilidade desta mudança, se necessário. **Não** remover fotos aprovadas, registros de moderação ou os buckets. Não há alteração destrutiva de fotos históricas.

## Validação antes de publicar
- QA SQL executado em transação no projeto remoto de homologação temporária com fragmentos das definições versionadas e fixtures sintéticas de `tests/sql/avatar-oficial.integration.sql`; rollback confirmado. Não equivale a OAuth e Storage reais.
- Testes de Edge Function com fetch/Storage simulados: apenas host Google autorizado, HTTPS, redirects bloqueados, MIME, limite de 5 MB, assinatura de bytes, limpeza em falha, MFA e quarentena.
- Após autorização: testar login Google com conta nova e sessão MFA, aprovar/rejeitar no painel, alternar contas, alterar imagem manualmente e conferir o mesmo avatar em desktop/mobile.

# Perfis personalizados — plano de ativação
- Nenhuma alteração no cadastro original, permissões atuais, OAuth, pagamentos ou aceites.
- Antes de publicar: aplicar SQL versionado ao projeto de produção, verificar RLS com visitantes verificados, anônimos, formando A/B e admin; verificar Storage sem JWT, URL assinada e tentativa de upload direto; publicar a Edge Function atualizada e testar upload JPG/PNG/WebP e limite de 5 MB.
- O frontend depende dessa implantação. Na falta da tabela, o painel conserva dados existentes e desabilita edição.
- As imagens substituídas não são removidas de imediato para evitar perda em gravações concorrentes ou incertas; planejar limpeza por API Storage somente de objetos sem referência e após intervalo de segurança.
- Rollback: reverter deploy frontend; manter tabela e bucket privados para preservar personalizações. Reverter Edge Function ao código anterior caso necessário; não excluir dados.

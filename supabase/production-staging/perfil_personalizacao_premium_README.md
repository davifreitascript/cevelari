# Complementos de perfil (premium)

Migração aditiva: `perfil_personalizacao_premium.sql`. Aplicar a migração antes de publicar o frontend.
O perfil existente continua com os mesmos RPCs, registros, regras de moderação, MFA e visibilidade.

- Tabela privada com FKs e RLS ativada; nenhum acesso direto via anon/authenticated.
- RPC de leitura distingue perfil público (campos ocultos omitidos no servidor) e titular validado.
- RPCs v2 chamam o salvamento pré-existente e salvam complementos na mesma transação.
- Links sociais por identificador e portfólio HTTPS restrito; textos e identificadores passam por moderação.
- Molduras meramente decorativas, sem alterar os selos oficiais.
- A aba Privacidade controla os campos adicionais e links; regras de biografia/seguidores permanecem inalteradas.
- Reversão: reverter o frontend ao commit anterior, mantendo a migração e os dados; não apagar dados por rollback.

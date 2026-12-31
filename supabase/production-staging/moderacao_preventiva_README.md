# Moderação preventiva — validação e ativação
Não aplicar em produção sem autorização. O SQL foi preparado como migração controlada (mesmo padrão de production-staging), não executada no banco real. Não há serviço de IA nem despesa de API.

- Texto: filtro no banco em novos nomes, usernames e biografias, com normalização, limites de palavra e algumas obfuscações. Campos históricos não alterados não são reavaliados. Ajuste termos no painel; não é detector semântico e pode deixar passar variantes ou bloquear conteúdo legítimo. Rejeições transacionais não geram log de texto.
- Fotos e capas do editor social: validação técnica existente + quarentena privada, inspeção por admin com MFA e seleção manual da imagem aprovada pelo dono. Foto de cadastro original e outras galerias/itens permanecem no fluxo existente; não são cobertas pela quarentena nesta fase. Não existe OCR/IA nem publicação automática. Não há exclusão automática nem banimento.
- Denúncias: categorias, limite de dez por 24h por usuário, uma denúncia pendente por perfil e denunciante, decisão registrada. Encerrar não remove um perfil nem aplica sanção. A revisão não exibe o denunciante.
- Quarentena: até 12 envios pendentes/recentes/hora por conta; 5 MB por arquivo. Definir política de retenção e limpeza de objetos não referenciados antes da ativação. Não baixar nem redistribuir material suspeito de ser ilícito; adotar protocolo de tratamento e encaminhamento apropriado.

## Checklist de homologação (ambiente isolado)
1. Verificar snapshot/backup, comparar políticas e versões; aplicar SQL e rodar tests/sql/moderacao-preventiva.integration.sql com privilégios de migração.
2. Implantar a Edge Function upload-imagem-seguro e build frontend apenas no ambiente isolado. Validar ambos os perfis com MFA e visitante verificado; testar sem MFA, sem sessão e outro proprietário.
3. Enviar foto/capa válidas, confirmar 202 e ausência de URL pública, rejeitar, aprovar, preservar mídia antiga e selecionar aprovada. Testar falha de upload, duas decisões concorrentes, tentativa de indicar caminho arbitrário e leitura de quarentena por visitante. Validar formatos, tamanho, recorte e toasts.
4. Testar cadastro, alteração de nome com prazo existente, username, bio, nomes lícitos, termos bloqueados e alterações de termos. Verificar RLS de contribuições, fotos antigas, notificações, contas e demais fluxos.
5. Denunciar perfil, duplicar denúncia, testar limite, fechar com admin MFA e verificar que outro usuário não lista denúncias. Revisar termos e privacidade antes da autorização.

## Ativação e rollback
Após aprovação: coordenar janela de manutenção, aplicar a migração, implantar Edge e frontend juntos; a versão antiga do editor não entende o novo retorno 202. Se necessário, suspender alterações de perfil e manter os controles de banco enquanto corrigimos; nunca remover a quarentena, decisões ou denúncias. Reverter código e desativar gatilhos novos somente mediante ação expressamente aprovada e preservando as tabelas, objetos e políticas existentes. Não usar a main nem o Supabase real para homologação.

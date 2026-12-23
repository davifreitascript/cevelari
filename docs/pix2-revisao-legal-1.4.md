# Revisão legal 1.4 — proposta, não vigente

## Termos de Uso — seção 6
Substituir o parágrafo que atribui a confirmação ao formando por:

O contribuinte poderá informar que realizou o pagamento e, no fluxo de contribuições assinadas, enviar comprovante opcionalmente. Essa informação não comprova a liquidação bancária nem aumenta a arrecadação. A confirmação é reservada à administração, mediante conferência independente de informações bancárias confiáveis, incluindo valor, beneficiário e referência bancária única. Sem informação suficiente, a solicitação permanece pendente ou poderá ser rejeitada. O formando não pode confirmar unilateralmente a contribuição. A confirmação administrativa não equivale a confirmação automática pela instituição financeira. Os mecanismos de integridade do código e do registro não comprovam a transferência. O fluxo legado poderá exigir comprovante.

## Política de Privacidade — seções 3 e 8
Acrescentar aos dados financeiros: declarações de pagamento, comprovantes quando enviados, referências bancárias, decisões administrativas, justificativas e registros de auditoria. Os comprovantes são armazenados de forma privada, com acesso restrito às pessoas autorizadas para análise. Não enviar extratos integrais, senhas ou credenciais bancárias. Os registros são tratados para análise de contribuições, prevenção de fraudes e exercício regular de direitos, observadas as bases legais e regras de retenção aplicáveis. A Celevari não consulta automaticamente extratos bancários nesta modalidade.

## Ativação
- Proposta sujeita à aprovação do responsável e revisão jurídica; não alterar documentos vigentes nem aceites históricos nesta etapa.
- Sincronizar a versão 1.4 no frontend e nas validações/RPCs do backend antes de ativar. Verificar todas as referências à versão 1.3, preservar histórico e solicitar novo aceite quando aplicável.
- Atualizar a data de aprovação somente após aprovação efetiva.
- Validar em staging o novo aceite, o acesso aos documentos, a compatibilidade com contribuições legadas e a rejeição de versões incorretas.
- Não publicar sem autorização explícita.

## Verificação remota — 22/12/2026
A Edge Function compartilhada legal.ts e as RPCs implantadas pix091_validar_aceite, pix091_formando_aceitou e pix_direto_criar_com_aceite exigem 1.3. registrar_meu_aceite_legal delega ao validador e preserva aceites por versão. A proposta 1.4 ainda não foi aprovada nem ativada. Bloquear a liberação do fluxo opcional até aprovação dos documentos, inventário completo das referências no frontend/backend e plano coordenado de ativação. Testar recuperação de contribuições 1.3 sem exigir retroativamente aceite 1.4 para consulta; distinguir nova criação de recuperação. Não reescrever aceites históricos. A confirmação administrativa exige evidência bancária independente; sem acesso autorizado a essa evidência, manter pendente. Nenhuma alteração de produção nesta auditoria.

## Inventário inicial e sequência de ativação
- src/lib/legal.ts e supabase/functions/_shared/legal.ts: constantes 1.3; alterar juntas somente após aprovação.
- src/pages/TermosDeUso.tsx e src/pages/PoliticaDePrivacidade.tsx: substituir afirmações sobre confirmação pelo formando e ausência de EndToEndId; atualizar data real de aprovação.
- src/components/AceiteLegal.tsx e RecebimentosComAceite.tsx: consomem constante compartilhada; testar renovação e histórico.
- RPCs pix091_validar_aceite, pix091_formando_aceitou, pix_direto_criar_com_aceite, consultar_meu_aceite_legal e registrar_meu_aceite_legal: revisar dependências e literais antes de gerar migração aditiva. Não alterar migrações aplicadas.
- Sequência: aprovar textos, inventariar referências restantes, preparar migração e testes, suspender novas criações mediante controle existente, sincronizar backend e frontend, verificar aceites novos e recuperação histórica, reabrir somente após autorização.
- Critérios: 1.4 aceito para novas criações após ativação; versões incorretas rejeitadas; consulta histórica 1.3 preservada; MFA e bloqueios legados mantidos. Inventário inicial não exaustivo; nenhuma ativação realizada.

## Aprovação do responsável
Em 22/12/2026, o responsável aprovou expressamente as minutas completas dos Termos de Uso (16 seções) e Política de Privacidade (18 seções) apresentadas na conversa, autorizando preparação técnica e testes na branch feat/pix2-integridade, sem publicação em produção. Aprovação editorial não equivale a revisão jurídica profissional nem à entrada em vigor. Preservar aceites históricos e não alterar a data de vigência atual até publicação autorizada.

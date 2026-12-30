# Acesso obrigatório à Celevari
Não publicar isoladamente. O checkout Mercado Pago permanece pausado.
1. Executar build, lint, testes e revisão do SQL, incluindo sessão real, Google, convite, recuperação, MFA/admin, visitante sem aprovação e pedido de formando.
2. Preparar o frontend e aplicar o SQL em janela coordenada no projeto correto. Não executar SQL de produção em homologação incorreta. Validar que anon não consegue consultar turma, álbum, presentes e RPCs de conteúdo; verificar uma conta real sem papel de formando.
3. Configurar buckets **formandos** e **presentes** como privados pelo painel Storage (não manipular metadados de Storage diretamente). Testar as URLs antigas sem sessão e as URLs assinadas através da interface. Álbum já é privado. Validar também uploads, edição, remoção e avatar nos painéis.
4. A URL assinada de cada imagem tem validade de 5 minutos; dados já baixados/cacheados anteriormente não podem ser revogados retroativamente.
5. A mesma rotina protegida por CAPTCHA e limite global envia a confirmação de e-mail. A reserva técnica aguardando confirmação não vira pedido pendente de aprovação sem solicitação explícita como formando. Não é criada função financeira nova.
6. Conferir política/termos para novo fluxo de visitante e registro de aceite antes de publicação; a versão em vigor não é alterada nesta etapa.
7. Rollback: reverter frontend, tornar os dois buckets públicos novamente somente com autorização, restaurar as políticas/GRANT originais, remover as novas políticas restritivas e restaurar definições anteriores das RPCs a partir do backup. Não apagar contas, cadastros, arquivos, cobranças ou aceites.

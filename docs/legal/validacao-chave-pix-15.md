# Tipos de chave Pix e documentos 1.5

A autorização em produção aceita CPF, CNPJ, telefone, e-mail e chave aleatória válidos. As regras de formato, chave principal ativa, declaração de titularidade, autorização, MFA, ambiente e aceite permanecem obrigatórias. O código Pix pode revelar e permitir o compartilhamento da chave, nome e cidade. A chave aleatória reduz a exposição, mas não oferece anonimato nem comprova a titularidade. A plataforma depende da declaração do formando.

Os documentos 1.5 substituem a exigência de chave aleatória. Os registros de aceites 1.3 permanecem inalterados; um novo aceite 1.5 é necessário para gerar novos Pix e ativar a chave. As páginas na versão anterior foram preservadas neste diretório como código-fonte. A versão 1.5 foi escolhida para distinguir esta alteração da proposta 1.4 tratada anteriormente.

Em homologação isolada, testes transacionais com dados fictícios verificaram os cinco tipos, validação, MFA, aceite, histórico, valor e códigos. A função HTTP Pix gerou códigos para todos os tipos com Turnstile simulado. O fluxo autenticado real com MFA testou aceite e autorização de CPF fictício. A função de cadastro foi verificada com requisições inválidas, sem efetuar cadastro. Não houve pagamento real, teste visual de navegador ou verificação real de titularidade bancária. A versão em produção da função de cadastro foi sincronizada no repositório para preservar sua verificação de imagem e reserva de convite.

A versão do banco, as funções Edge que validam documentos e o frontend precisam ser publicados coordenadamente. Pode haver breve indisponibilidade para novas contribuições e cadastros durante a transição. Não alterar registros históricos ou remover MFA como contingência.

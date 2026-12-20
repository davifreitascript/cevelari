<div align="center">

# Celevari

**Plataforma digital de formaturas e listas de presentes**

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-181818?style=flat-square&logo=supabase)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0891B2?style=flat-square&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel)

[**Acessar aplicação**](https://formandos.vercel.app/)

</div>

## Sobre o projeto

O Celevari é uma aplicação web desenvolvida para centralizar a apresentação de turmas de formatura, o cadastro de formandos e a gestão de listas de presentes personalizadas.

A plataforma conecta formandos, visitantes e administradores em uma experiência digital responsiva, com diferentes níveis de acesso e uma proposta de contribuição financeira por meio de Pix.

## Funcionalidades

### Área pública

- Apresentação da turma e dos formandos.
- Galeria de imagens.
- Consulta de listas de presentes.
- Interface responsiva para dispositivos móveis e desktops.

### Área do formando

- Cadastro por link individual de uso único.
- Perfil personalizado com foto, curso e mensagem.
- Autenticação individual.
- Cadastro, edição e gerenciamento dos próprios presentes.

### Área administrativa

- Painel de gerenciamento de formandos.
- Geração e gerenciamento de links de cadastro.
- Controle de publicação de perfis.
- Acesso restrito a administradores autorizados.

## Tecnologias utilizadas

| Tecnologia | Finalidade |
| --- | --- |
| React | Desenvolvimento da interface |
| TypeScript | Tipagem estática |
| Vite | Ambiente de desenvolvimento e build |
| Tailwind CSS | Estilização e responsividade |
| React Router | Navegação e gerenciamento de rotas |
| Supabase | Banco de dados, autenticação e armazenamento |
| PostgreSQL | Persistência e modelagem relacional |
| Supabase Edge Functions | Processamento de operações no servidor |
| Vercel | Hospedagem da aplicação |

## Arquitetura

```mermaid
flowchart TD
    U[Visitantes, formandos e administradores] --> F[React + TypeScript]
    F --> A[Supabase Auth]
    F --> D[PostgreSQL + RLS]
    F --> S[Supabase Storage]
    F --> E[Edge Functions]
    E --> D
    E --> S
```

A aplicação utiliza uma arquitetura com front-end baseado em componentes e serviços de back-end fornecidos pelo Supabase. A autorização de acesso aos dados é aplicada no banco, complementando a proteção de rotas na interface.

## Segurança e controle de acesso

- Autenticação com Supabase Auth.
- Políticas de Row Level Security (RLS).
- Separação de permissões entre administradores, formandos e visitantes.
- Tokens individuais de cadastro invalidados após a utilização.
- Restrições de acesso às operações de gerenciamento de presentes.
- Operações privilegiadas processadas no servidor.

## Integração de pagamentos

O projeto contempla a integração com o Mercado Pago para contribuições via Pix, com geração de QR Codes dinâmicos e distribuição de valores por meio de split de pagamentos.

A disponibilidade desse fluxo depende da configuração das credenciais, da autorização das contas recebedoras e da validação da integração em produção.

## Executando localmente

### Pré-requisitos

- Node.js compatível com a versão do Vite utilizada no projeto.
- npm.
- Projeto configurado no Supabase.

### Instalação

Clone o repositório pelo GitHub e, no diretório do projeto, execute:

```bash
npm install
npm run dev
```

Configure as variáveis de ambiente exigidas pela aplicação antes de iniciar o servidor. Também é necessário configurar o esquema do banco, as políticas de acesso, os buckets de armazenamento e as funções utilizadas pelo projeto.

Não publique arquivos de ambiente com credenciais privadas ou chaves administrativas.

### Build de produção

```bash
npm run build
npm run preview
```

## Changelog

A página pública [Changelog](https://celevari.vercel.app/changelog) reúne as novidades, melhorias, correções e alterações de segurança. Ao entregar uma mudança, atualize `src/data/changelog.ts`, inserindo a entrada no grupo da data apropriada (horário de Brasília) ou criando um novo grupo no topo. Use uma descrição clara e pública, sem expor credenciais, dados pessoais ou detalhes operacionais sensíveis. Não anuncie uma correção ainda não entregue.

## Status do projeto

Em desenvolvimento contínuo, com foco na evolução das funcionalidades, segurança, experiência do usuário e integração de pagamentos.

## Autor

**Davi Freitas**

Desenvolvimento Web Full Stack

[GitHub](https://github.com/davifreitascript)

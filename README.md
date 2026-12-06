# Varejão Store

Monorepo da loja Varejão. A base entrega a API, o schema do banco, a autenticação/autorização, a loja web, o back-office desktop e a CI. Vendas e operação entram nas próximas fases.

A fonte das decisões de arquitetura é [`docs/arquitetura_loja.pdf`](./docs/arquitetura_loja.pdf) e as convenções de engenharia estão em [`AGENTS.md`](./AGENTS.md).

## Stack

- **API:** Fastify 5, Zod 4, Drizzle ORM, better-auth (plugin admin + bearer)
- **Banco:** PostgreSQL 18 (usa `uuidv7()` nativo)
- **Vitrine:** Next.js 16 (`apps/web`)
- **Back-office:** Tauri 2 + Vite + React (`apps/desktop`)
- **Ferramentas:** pnpm 12, Turborepo, TypeScript, ESLint, Prettier, Vitest

## Requisitos

- Node.js >= 24
- pnpm 12 (`corepack enable` ou instalação global)
- Docker (para o Postgres local)
- Rust stable e as dependências de build do Tauri (para rodar o desktop nativo)
- WebView2 no Windows

## Setup local

```sh
pnpm install
cp .env.example .env

# gere um segredo real e cole em BETTER_AUTH_SECRET
pnpm dlx auth@latest secret

docker compose -f infra/docker-compose.yml up -d
pnpm db:migrate

pnpm dev
```

A API sobe em `http://localhost:3001`. Verifique com `GET /v1/health`.

### Desktop (back-office)

O desktop usa o mesmo login da API. Em produção, o token Bearer fica no cofre de credenciais do sistema operacional (comando Rust), nunca em `localStorage`. Fora do Tauri (navegador, para desenvolvimento de UI), o token fica apenas em memória.

```sh
# UI no navegador em http://localhost:1420
pnpm --filter @varejao-store/desktop dev

# aplicativo nativo (compila o shell Rust)
pnpm --filter @varejao-store/desktop tauri:dev
```

Copie `apps/desktop/.env.example` para `apps/desktop/.env` se precisar apontar para outra API. As origens de desenvolvimento do desktop já estão no `CORS_ORIGINS` padrão do `.env.example`.

### Primeiro administrador

O primeiro admin é criado por CLI, não por cadastro público:

```sh
pnpm auth:create-admin --email admin@example.com --password 'senha-forte' --name 'Admin'
```

Depois disso, funcionários só podem ser criados por um `admin`.

## Scripts

| Comando                  | O que faz                        |
| ------------------------ | -------------------------------- |
| `pnpm dev`               | API, web e desktop em modo watch |
| `pnpm build`             | Build de todos os apps           |
| `pnpm lint`              | ESLint em todos os pacotes       |
| `pnpm check-types`       | TypeScript em todos os pacotes   |
| `pnpm test`              | Vitest em todos os pacotes       |
| `pnpm format`            | Prettier com escrita             |
| `pnpm format:check`      | Prettier sem escrita             |
| `pnpm db:generate`       | Gera migration do Drizzle        |
| `pnpm db:migrate`        | Aplica migrations no Postgres    |
| `pnpm db:studio`         | Abre o Drizzle Studio            |
| `pnpm auth:generate`     | Regenera o schema do better-auth |
| `pnpm auth:create-admin` | Cria o primeiro administrador    |

O aplicativo Tauri completo (instalador) é gerado com `pnpm --filter @varejao-store/desktop tauri:build`.

## Estrutura

```text
apps/
  api/                 Fastify + better-auth + Drizzle
  web/                 Vitrine Next.js
  desktop/             Back-office Tauri 2 + Vite + React
    src-tauri/         Shell Rust, cofre de credenciais e configuração do Tauri
packages/
  contracts/           Permissões, contratos de sessão, erros e tipos compartilhados
  db/                  Schema Drizzle, cliente e migrations
  eslint-config/       Configuração compartilhada de lint
  typescript-config/   Configuração compartilhada de TypeScript
  ui/                  Componentes compartilhados (fase 2)
infra/
  docker-compose.yml   Postgres local
.github/workflows/     CI
```

## Rotas principais

- `GET /v1/health` — saúde da API
- `/v1/auth/*` — better-auth (sessão por cookie na web; Bearer no desktop)
- `GET /v1/store/me` — sessão atual
- `/v1/store/*` — vitrine pública/autenticada
- `/v1/admin/*` — catálogo, estoque, relatórios e operação (staff com permissão)

## Convenções

- Dinheiro em centavos (`bigint` no banco), nunca `float`.
- IDs de negócio são UUID v7; datas em UTC.
- Regra de negócio fica só na API; frontends apenas exibem e enviam intenções.
- Erros seguem um formato inspirado no RFC 9457 com `code` estável e `traceId`.
- Código, identificadores, comentários e commits em inglês; texto de UI em pt-BR.

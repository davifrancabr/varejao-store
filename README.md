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

Você também pode usar as variáveis `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` e `BOOTSTRAP_ADMIN_NAME`.

## Estrutura

```text
apps/
  api/        API Fastify (porta 3001)
  desktop/    Back-office Tauri + Vite/React
  web/        Vitrine Next.js
packages/
  contracts/  Contratos Zod/TS compartilhados (auth, erros, paginação)
  db/         Drizzle schema, client e migrations
  ui/         Componentes compartilhados (em evolução)
infra/        docker-compose (Postgres)
docs/         Documentação e PDF de arquitetura
```

## Scripts

| Comando                             | O que faz                                                           |
| ----------------------------------- | ------------------------------------------------------------------- |
| `pnpm dev`                          | Sobe API, web e o Vite do desktop (não abre a janela Tauri)         |
| `pnpm build`                        | Build de API, web e bundle Vite do desktop                          |
| `pnpm lint`                         | ESLint em todos os pacotes                                          |
| `pnpm check-types`                  | Typecheck em todos os pacotes                                       |
| `pnpm test`                         | Testes unitários (Vitest), sem banco                                |
| `pnpm format` / `pnpm format:check` | Prettier                                                            |
| `pnpm db:generate`                  | Gera migration Drizzle (revisar o SQL gerado)                       |
| `pnpm db:migrate`                   | Aplica migrations                                                   |
| `pnpm db:studio`                    | Drizzle Studio                                                      |
| `pnpm auth:generate`                | Regenera o schema do better-auth (`packages/db/src/schema/auth.ts`) |

O Turbo detecta agentes de IA e pode atualizar o bloco gerenciado no `AGENTS.md`. Mantenha-o commitado.

## Testes

```sh
pnpm test                                          # unitários, sem banco
pnpm --filter @varejao-store/api test:integration  # API real + Postgres real
pnpm --filter @varejao-store/web test:e2e          # Playwright (sobe o Next em :3000)
pnpm --filter @varejao-store/desktop test:e2e      # Playwright (sobe o Vite em :1420)
```

Os testes de integração exigem `TEST_DATABASE_URL` apontando para um Postgres 18 **descartável**: eles aplicam as migrations e truncam as tabelas. Nunca aponte para um banco com dados reais. Exemplo:

```sh
docker compose -f infra/docker-compose.yml exec postgres createdb -U varejao varejao_test
export TEST_DATABASE_URL=postgres://varejao:varejao@localhost:5432/varejao_test
```

O Playwright precisa dos browsers instalados:

```sh
pnpm --filter @varejao-store/web exec playwright install chromium
```

O smoke do desktop não precisa da API. O login E2E só roda quando `E2E_STAFF_EMAIL` e `E2E_STAFF_PASSWORD` estão definidos; nesse caso o Playwright sobe a API automaticamente (com `DATABASE_URL` já migrado e um usuário staff criado).

## Autenticação e papéis

- Autenticação: better-auth em `/v1/auth/*` (sessão por cookie na web, Bearer no desktop).
- Papéis: `customer`, `admin`, `manager`, `stock_clerk`, `sales`.
- A API autoriza por **permissão** (não por nome de papel). Fonte: `packages/contracts/src/auth/access.ts`.
- Rotas: `/v1/store/*` (cliente autenticado, escopo por `user.id`) e `/v1/admin/*` (staff + permissão).

## Convenções

- Regra de negócio só na API.
- Dinheiro em centavos (`bigint`) + moeda; nunca `float`.
- Tabelas/colunas `snake_case`, PK UUID v7, datas `timestamptz` em UTC.
- Ledgers (`stock_movements`, `audit_logs`, histórico) são append-only.
- Mudou a API? Atualize `packages/contracts` primeiro.
- Mudou auth/plugins/campos do better-auth? Rode `pnpm auth:generate`, revise o diff e gere migration.
- Veja [`AGENTS.md`](./AGENTS.md) para as regras completas.

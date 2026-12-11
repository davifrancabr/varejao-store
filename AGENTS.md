<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.

<!-- END:turborepo-agent-rules -->

# AGENTS.md

Guia para agentes que trabalham neste repositório. Leia antes de alterar qualquer coisa.

## 1. Estado atual (leia primeiro)

A base do monorepo, a API, a vitrine web e o esqueleto do back-office desktop estão implementados. Catálogo/estoque têm rotas na API e telas iniciais no desktop; vendas e operação ainda não existem.

| Caminho                      | Estado real                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/api`                   | Fastify + Zod + Drizzle + better-auth (`@varejao-store/api`); health, `/v1/auth/*`, `/v1/store/*`, `/v1/admin/*`, guardas por permissão e Vitest |
| `apps/web`                   | Vitrine Next.js (`@varejao-store/web`)                                                                                                           |
| `apps/desktop`               | Back-office Tauri 2 + Vite + React (`@varejao-store/desktop`); login Bearer, sessão no cofre do SO, dashboard, catálogo e estoque                |
| `packages/db`                | Drizzle schema/client + migrations; auth, customer identity, audit e idempotência                                                                |
| `packages/contracts`         | Acesso/papéis, schema de sessão, catálogo/estoque, problem details RFC 9457, dinheiro e paginação                                                |
| `packages/ui`                | Ainda são componentes de exemplo do starter                                                                                                      |
| `packages/eslint-config`     | Config compartilhada (`base`, `node`, `next-js`, `react-internal`)                                                                               |
| `packages/typescript-config` | Configs compartilhadas (`base`, `nextjs`, `react-library`)                                                                                       |
| `infra`                      | `docker-compose.yml` com Postgres 18 (necessário para `uuidv7()`)                                                                                |
| `.github/workflows/ci.yml`   | Format, lint, check-types, test, build, migrations, testes de integração e Playwright em Postgres 18 no GitHub Actions                           |

- Vendas e deploy ainda não estão configurados.
- O banco local não sobe automaticamente: rode `docker compose -f infra/docker-compose.yml up -d` e aplique as migrations.
- A fonte de arquitetura continua sendo `docs/arquitetura_loja.pdf`.
- O `README.md` foi atualizado com o setup real, incluindo o desktop.

## 2. Comandos reais

Use **pnpm** (nunca npm/yarn). Node `>=24` e pnpm `12.26.0` (ver `package.json`). Rode da raiz.

```sh
pnpm install                          # instala/regenera o lockfile

pnpm check-types                      # tsc via turbo (é "check-types", NÃO "typecheck")
pnpm lint                             # eslint via turbo
pnpm test                             # vitest via turbo
pnpm format                           # prettier --write
pnpm format:check                     # prettier --check
pnpm build                            # turbo run build (API, web e bundle Vite do desktop)
pnpm dev                              # turbo run dev (API, web e Vite do desktop)

pnpm db:generate                      # drizzle-kit generate
pnpm db:migrate                       # drizzle-kit migrate (precisa do Postgres)
pnpm db:studio                        # drizzle-kit studio
pnpm auth:generate                    # regenera packages/db/src/schema/auth.ts
pnpm auth:create-admin --email admin@example.com --password '...' --name 'Admin'

pnpm --filter @varejao-store/api lint
pnpm --filter @varejao-store/api check-types
pnpm --filter @varejao-store/api test
pnpm --filter @varejao-store/api test:integration # precisa de TEST_DATABASE_URL (Postgres 18 descartável)

pnpm --filter @varejao-store/desktop dev        # UI no navegador em :1420
pnpm --filter @varejao-store/desktop tauri:dev  # app nativo (compila Rust)
pnpm --filter @varejao-store/desktop tauri:build
pnpm --filter @varejao-store/desktop test:e2e   # Playwright (sobe o Vite)
pnpm --filter @varejao-store/web test:e2e       # Playwright (sobe o Next)
cd apps/desktop/src-tauri && cargo check        # shell Rust/cofre
```

- `turbo.json` define as tasks `build`, `dev`, `lint`, `check-types`, `test`.
- `pnpm dev` sobe API, web e o Vite do desktop, mas **não** abre o app Tauri; use `tauri:dev`.
- `pnpm build` compila a API e a web e gera o bundle Vite do desktop; o instalador Tauri só sai em `tauri:build`.
- `pnpm test` roda testes unitários/smoke em `apps/api`, `packages/contracts` e `apps/desktop` (Vitest), sem banco.
- `pnpm --filter @varejao-store/api test:integration` roda contra Postgres real (`TEST_DATABASE_URL`), aplica as migrations e **trunca** as tabelas; use um banco descartável, nunca o de desenvolvimento.
- `pnpm --filter @varejao-store/{web,desktop} test:e2e` roda o Playwright; o login E2E do desktop exige `E2E_STAFF_EMAIL`/`E2E_STAFF_PASSWORD` e sobe a API automaticamente.
- Ao criar app/pacote, adicione scripts `lint`, `check-types`, `test` (e `build`/`dev` quando fizer sentido) para o turbo encontrá-los.

## 3. Armadilhas conhecidas (considere ao tocar)

- **Better Auth gera as tabelas de auth:** `pnpm auth:generate` sobrescreve `packages/db/src/schema/auth.ts`. Não edite esse arquivo à mão. O CLI gera `id` como `text`; o runtime grava UUID v7 via `advanced.database.generateId`. As demais tabelas usam `uuid` com `uuidv7()`. Os timestamps das tabelas de auth seguem o template do CLI (`timestamp` sem timezone); tabelas de negócio usam `timestamptz`.
- **Postgres 18+:** o schema usa `uuidv7()` nativo. O `docker-compose.yml` já usa `postgres:18-alpine`.
- **Migrations:** revise todo SQL gerado. Triggers e constraints que o Drizzle não modela ficam em migrations custom: `0001_updated_at_triggers.sql` (updated_at) e `0002_auth_role_and_audit_guards.sql` (CHECK de `users.role` e append-only em `audit_logs`). `drizzle-kit generate` não recria esses objetos.
- **pnpm 12 bloqueia build scripts:** a allowlist fica em `allowBuilds` no `pnpm-workspace.yaml` (hoje só `esbuild`). Não remova sem substituir; sem isso `pnpm install` falha.
- **Token do desktop:** o token Bearer é gravado/lido/limpo pelo cofre do SO via comandos Rust `save_session_token`/`load_session_token`/`clear_session_token` (`apps/desktop/src-tauri/src/lib.rs`, crate `keyring` com backend por SO). Nunca use `localStorage`. Fora do Tauri (navegador, só para dev de UI), o fallback é memória.
- **CORS do desktop:** o default de `CORS_ORIGINS` em `apps/api/src/env.ts` inclui `http://localhost:1420`, `http://tauri.localhost` e `tauri://localhost`. O login Bearer depende de `Set-Auth-Token` em `exposedHeaders`; sem isso o header não é legível no WebView.
- **Vite do desktop:** o build usa `target: 'es2022'`; não volte para `safari13`, que quebra o bundle em transformação de destructuring. `apps/desktop/src-tauri/target` e `gen/schemas` ficam fora do git.
- **Managed block:** o bloco `<!-- BEGIN:turborepo-agent-rules -->` é reescrito pelo turbo. Mantenha-o commitado.
- Antes de mexer em config do turbo, leia os docs empacotados em `node_modules/turbo` (veja o bloco acima), não confie na memória.

## 4. Arquitetura alvo (decisões a respeitar)

**Superfícies:** API única em `apps/api` (Fastify + Zod + Drizzle + better-auth); loja web em `apps/web` (Next.js App Router); back-office em `apps/desktop` (Tauri 2 + Vite + React). Pacotes: `packages/db`, `packages/contracts`, `packages/ui`.

**Princípios inegociáveis:**

1. Regra de negócio vive só na API. Web/desktop só exibem e enviam intenções; **nada** de regra (preço, estoque, permissão, transição de status) no front nem no Rust.
2. O banco se protege com constraints (`CHECK`, `UNIQUE`, FK); validação de aplicação não basta.
3. Ledgers são auditáveis e append-only: nunca altere/apague `stock_movements`, `audit_logs`, `order_status_history`, `refunds`.
4. `packages/contracts` é a fonte dos tipos da API: mudou formato, altere contracts primeiro e deixe o compilador apontar web/desktop.
5. Autenticação é do better-auth. Não escreva login, sessão, hash, verificação de e-mail ou 2FA à mão.
6. Monólito modular. Nada de microsserviços, Elasticsearch ou fila offline no desktop (fase 2), salvo decisão nova.

**Banco (`packages/db`):**

- Tabelas/colunas `snake_case`, tabelas no plural; PK `id` UUID v7; datas `timestamptz` em UTC.
- Dinheiro em `bigint` de **centavos** + `currency` (padrão `BRL`). Nunca `float`/`numeric` solto.
- `product_variants` é a unidade vendável/estocável; carrinho, estoque, compras e pedidos referenciam `variant_id`, nunca `product_id`.
- `stock_levels` (saldo materializado) e `stock_movements` (ledger) são atualizados na **mesma transação**. Invariantes: `on_hand >= 0`, `reserved >= 0`, `reserved <= on_hand`; disponível = `on_hand - reserved`.
- `order_items` e endereços do pedido são **snapshots**; não recalcule do catálogo.
- Toda FK é declarada e indexada; `ON DELETE RESTRICT` por padrão, `CASCADE` só em dependência pura (itens de carrinho, junções).
- `updated_at` por trigger nas tabelas mutáveis; `deleted_at` só no catálogo.
- Tabelas do better-auth (`users`, `sessions`, `accounts`, `verifications`, `two_factors`) são geradas por `auth:generate`; não edite à mão. Não adicione colunas de negócio em `users` (dados de cliente vão em `customer_profiles`/`customer_addresses`).
- Migrations só para frente; **nunca edite uma migration já aplicada**; mudança destrutiva em duas etapas.

**Autenticação/autorização:**

- Uma tabela `users`; papéis em `users.role`: `customer`, `admin`, `manager`, `stock_clerk`, `sales`. Staff = qualquer um diferente de `customer`.
- Permissões ficam em código, com `createAccessControl`/`ac.newRole` em `packages/contracts/src/auth/access.ts`. A API **impõe por permissão** (`stock: ["adjust"]`), nunca por comparação de nome de papel.
- Plugins: `admin` (`defaultRole: "customer"`, `adminRoles: ["admin"]`), `twoFactor` (fase 2, staff), `bearer` (desktop).
- `/v1/auth/*` é do better-auth. `/v1/store/*` exige sessão e filtra por `session.user.id` no repositório (anti-IDOR). `/v1/admin/*` exige sessão + staff + permissão.
- Web: sessão por cookie. Desktop: token `Bearer` guardado no **cofre do SO via comando Rust**; nunca em `localStorage`.
- Funcionário só é criado por `admin`; primeiro admin por seed/CLI; mudança de papel auditada; desligar = banir + revogar sessões.
- Não crie tabelas próprias de `customers`, `staff_users`, `roles`, `permissions` ou `refresh_tokens`.

**API (`apps/api`):**

- Módulos em `modules/<dominio>/` com `routes` → `service` → `repository`; módulos só se falam pela API pública (arquivo `index`) do outro.
- REST JSON sob `/v1`: `/v1/auth`, `/v1/store`, `/v1/admin`. Recursos no plural; ações como sub-recurso (`POST /v1/admin/orders/{id}/cancel`). JSON `camelCase` na borda; banco `snake_case`.
- Listas grandes: paginação por cursor e ordenação/filtro por allowlist (nunca coluna arbitrária).
- Erro único inspirado no RFC 9457 (`type`, `title`, `status`, `detail`, `code` estável, `errors[]`, `traceId`).
- `Idempotency-Key` em checkout, ajuste de estoque e reembolso; `version` + `If-Match` em recursos editáveis do back-office.
- Checkout recalcula preços no servidor e, numa transação, cria pedido `pending_payment`, itens snapshot e reservas com expiração. Ajuste de estoque grava movimentação + saldo + auditoria na mesma transação. Transição de status grava `order_status_history`.
- Nunca toque em dados de cartão; `cost_cents` nunca aparece em `/v1/store`; webhooks verificam assinatura e deduplicam por evento do provedor.

## 5. Convenções de trabalho

- **Idioma:** código, identificadores, comentários e commits em **inglês**; texto de UI em **pt-BR** via i18n.
- TypeScript estrito. Evite `any`; valide entradas externas (HTTP, webhook, env, arquivo) com Zod. Env é validada na inicialização (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`).
- Prettier decide formatação. Commits em Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`), um assunto por commit. Comite sempre que adicionar e/ou modificar algum código
- Mudanças pequenas e focadas; não refatore código alheio à tarefa. Não adicione dependência sem justificar e fixe versões.
- Se mudar API, atualize `packages/contracts` (e OpenAPI) antes de web/desktop. Se mudar plugins/campos do better-auth: `auth:generate` → revisar diff → migration. Se criar/mudar permissão, edite `packages/contracts/auth/access.ts` e a matriz de testes.
- Roadmap: 0 Fundação → 1 Catálogo/estoque → 2 Vitrine → 3 Venda → 4 Operação → 5 Maturidade. Trabalhe na fase atual; não antecipe fases.

**Testes:** Vitest para regras puras (`pnpm test`); integração da API com Postgres real em `apps/api/test/integration` (**não** mocke banco nem auth), incluindo matriz 401/403/sucesso para todas as rotas `/v1/admin/*` e concorrência da última unidade de estoque; Playwright para smoke/E2E de `apps/web` e `apps/desktop`. Bug corrigido ganha teste que o reproduz.

**Definição de pronto (quando a base existir):** `pnpm check-types` e `pnpm lint` passam; testes relevantes passam; migration criada/aplicada se houve schema; contracts/OpenAPI atualizados se houve API; nenhuma regra das seções 4/5 violada; este arquivo atualizado se uma convenção mudou.

**Nunca faça:** commitar segredos/`.env`; editar migration aplicada; alterar/apagar ledger, auditoria, histórico ou reembolso; confiar em preço/total/papel/permissão vindos do cliente; expor `cost_cents`, hash, segredo TOTP, token ou dado de outro cliente; usar `--no-verify` ou desabilitar teste/lint para "passar".

## 6. Referências

- `docs/arquitetura_loja.pdf`: arquitetura, diagramas ER, enums e regras de integridade.
- `AGENTS.md` (este arquivo) é a fonte das decisões de engenharia.
- Docs do Turborepo empacotados em `node_modules/turbo/docs/` (leia antes de mudar `turbo.json`).
- `README.md`: setup local, scripts e estrutura.

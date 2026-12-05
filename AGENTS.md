<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.

<!-- END:turborepo-agent-rules -->

# AGENTS.md

Guia para agentes que trabalham neste repositório. Leia antes de alterar qualquer coisa.

## 1. Estado atual (leia primeiro)

O repo está no início da migração de um starter Turborepo para o projeto real. Muito do que este arquivo descreve como arquitetura é **alvo**, ainda não implementado.

| Caminho                      | Estado real                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `apps/api`                   | Apenas `package.json` stub (`"name": "api"`, sem deps, `test` que falha)              |
| `apps/web`, `apps/desktop`   | Não existem. Foram removidos do starter; as deleções estão sem commit                 |
| `packages/db`                | Vazio (`.gitkeep`)                                                                    |
| `packages/contracts`         | Vazio (`.gitkeep`)                                                                    |
| `packages/auth`              | Vazio (`.gitkeep`); papel ainda não decidido — o spec põe o better-auth em `apps/api` |
| `packages/ui`                | Componentes de exemplo do starter (`button.tsx` etc.)                                 |
| `packages/eslint-config`     | Config do starter, renomeada para `@varejao-store/eslint-config`                      |
| `packages/typescript-config` | Config do starter, renomeada para `@varejao-store/typescript-config`                  |
| `infra`                      | Vazio (`.gitkeep`); sem docker-compose, CI ou deploy                                  |

- Não há web, desktop, testes, CI, migrations ou banco configurado ainda.
- `README.md` ainda é o boilerplate do Turborepo: **ignore-o**. A fonte de arquitetura é `docs/arquitetura_loja.pdf`.
- `pnpm-lock.yaml` está desatualizado (ainda lista `apps/docs`, `apps/web` e o escopo `@repo/*`). Rode `pnpm install` para regenerar.
- `apps/api/package.json` e os pacotes vazios são placeholders; não os trate como implementação existente.

## 2. Comandos reais

Use **pnpm** (nunca npm/yarn). Node `>=24` e pnpm `11.25.0` (ver `package.json`). Rode da raiz.

```sh
pnpm install                          # instala/regenera o lockfile

pnpm check-types                      # tsc via turbo (é "check-types", NÃO "typecheck")
pnpm lint                             # eslint via turbo
pnpm format                           # prettier --write "**/*.{ts,tsx,md}"
pnpm build                            # turbo run build
pnpm dev                              # turbo run dev

pnpm --filter @varejao-store/ui lint
pnpm --filter @varejao-store/ui check-types
```

- Só existem os scripts acima. **Ainda não existem** `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm auth:*` nem `pnpm db:*`. Crie-os no `package.json` raiz quando implementar, e atualize este arquivo.
- `turbo.json` define as tasks `build`, `dev`, `lint`, `check-types`. Não há task `test` ainda.
- `pnpm dev` e `pnpm build` hoje não executam nada útil: nenhum pacote define `dev`/`build`. Não conclua que estão quebrados.
- Ao criar app/pacote, adicione scripts `lint`, `check-types` (e `build`/`dev` quando fizer sentido) para o turbo encontrá-los.
- `pnpm --filter api test` roda o placeholder que sempre falha; substitua quando houver testes de verdade.

## 3. Armadilhas conhecidas (conserte ao tocar)

- **Escopo inconsistente:** os pacotes se chamam `@varejao-store/*`, mas `packages/ui/tsconfig.json` estende `@repo/typescript-config/react-library.json` e `packages/ui/eslint.config.mjs` importa `@repo/eslint-config/react-internal`. Isso quebra `lint`/`check-types` até corrigir para `@varejao-store/*`.
- **Lockfile sujo:** importers de `apps/docs` e `apps/web` e dependências `@repo/*` continuam no `pnpm-lock.yaml`. Não recrie esses apps a partir do histórico; eles eram o starter.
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
- Permissões ficam em código, com `createAccessControl`/`ac.newRole` em `packages/contracts/auth/access.ts` (ainda vazio). A API **impõe por permissão** (`stock: ["adjust"]`), nunca por comparação de nome de papel.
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
- Prettier decide formatação. Commits em Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`), um assunto por commit.
- Mudanças pequenas e focadas; não refatore código alheio à tarefa. Não adicione dependência sem justificar e fixe versões.
- Se mudar API, atualize `packages/contracts` (e OpenAPI) antes de web/desktop. Se mudar plugins/campos do better-auth: `auth:generate` → revisar diff → migration. Se criar/mudar permissão, edite `packages/contracts/auth/access.ts` e a matriz de testes.
- Roadmap: 0 Fundação → 1 Catálogo/estoque → 2 Vitrine → 3 Venda → 4 Operação → 5 Maturidade. Trabalhe na fase atual; não antecipe fases.

**Testes (alvo, ainda inexistentes):** Vitest para regras puras; integração da API com Postgres real/Testcontainers (**não** mocke banco nem auth); matriz de autorização para cada rota `/v1/admin/*` (sem sessão 401, `customer` 403, staff sem permissão 403, com permissão sucesso); teste de concorrência da última unidade de estoque; Playwright para fluxos E2E. Bug corrigido ganha teste que o reproduz.

**Definição de pronto (quando a base existir):** `pnpm check-types` e `pnpm lint` passam; testes relevantes passam; migration criada/aplicada se houve schema; contracts/OpenAPI atualizados se houve API; nenhuma regra das seções 4/5 violada; este arquivo atualizado se uma convenção mudou.

**Nunca faça:** commitar segredos/`.env`; editar migration aplicada; alterar/apagar ledger, auditoria, histórico ou reembolso; confiar em preço/total/papel/permissão vindos do cliente; expor `cost_cents`, hash, segredo TOTP, token ou dado de outro cliente; usar `--no-verify` ou desabilitar teste/lint para "passar".

## 6. Referências

- `docs/arquitetura_loja.pdf`: arquitetura, diagramas ER, enums e regras de integridade.
- `AGENTS.md` (este arquivo) é a fonte das decisões de engenharia enquanto o código não existe.
- Docs do Turborepo empacotados em `node_modules/turbo/docs/` (leia antes de mudar `turbo.json`).
- `README.md` está obsoleto (boilerplate do starter).

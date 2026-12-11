# ADR 0001 - Revisão integrada das Fases 0, 1 e 2

- Status: Aprovada (saneamento autorizado; Fase 3 bloqueada até cumprir critérios)
- Data: 2026-12-11
- Decisores: time de engenharia
- Escopo revisado: Fase 0 (fundação), Fase 1 (catálogo/estoque) e Fase 2 (vitrine/carrinho) — monorepo, API, auth/authz, DB/migrations, contratos, desktop, web, CI, testes e aderência ao `AGENTS.md` / `docs/arquitetura_loja.pdf`.
- ADRs relacionadas: `0002-phase-1-catalog-stock-review.md`, `0003-phase-2-storefront-cart-review.md`.

## Contexto

Foi solicitada validação da estrutura/testes e revisão completa do projeto nas fases já presentes no repositório (0, 1 e 2), com geração de ADR(s) antes de qualquer implementação adicional. **Nenhuma implementação de fase seguinte (3+) nem correção de código deve começar antes da aprovação destas ADRs.**

O `AGENTS.md` define o roadmap: 0 Fundação → 1 Catálogo/estoque → 2 Vitrine → 3 Venda → 4 Operação → 5 Maturidade, e orienta "trabalhe na fase atual; não antecipe fases". O repositório, porém, já contém implementação parcial das Fases 1 e 2.

## Evidências coletadas (execução local)

Comandos executados na revisão:

```sh
pnpm format:check   # OK
pnpm lint           # OK (Turbo, 6 tarefas; cache hit)
pnpm check-types    # OK (Turbo, 6 tarefas; cache hit)
pnpm test           # OK (Turbo, 3 pacotes com testes: api/contracts/desktop; cache hit)
pnpm build          # OK (api/web/desktop; cache hit)
pnpm --filter @varejao-store/db db:check      # OK ("Everything's fine")
pnpm db:generate && git diff --name-only -- packages/db/migrations  # sem diff
git status --short --branch  # limpo (main...origin/main) no momento da revisão
```

Observações:

- Resultados com cache do Turborepo indicam execução anterior bem-sucedida no mesmo workspace; não substituem execução em ambiente limpo/CI.
- `pnpm test` cobriu apenas `apps/api`, `packages/contracts` e `apps/desktop` (pacotes com script `test`). `apps/web` não possui script `test`.
- Não foram executados testes de integração com Postgres real/Testcontainers, E2E Playwright, nem validação Tauri/Rust além do build do bundle Vite.

## Resumo executivo

A base técnica das Fases 0-2 existe e os checks atuais passam. O projeto **não está pronto para avançar para Fase 3** sem decisão formal de baseline e correções bloqueadoras.

Principais bloqueadores transversais:

1. **Cobertura de testes muito abaixo do mínimo** exigido pelo `AGENTS.md` (sem integração real Postgres/Testcontainers, sem matriz de autorização por rota `/v1/admin/*`, sem teste de concorrência de estoque, sem E2E, sem testes web).
2. **Escopo adiantado sem aceite formal** (Fases 1/2 parcialmente implementadas antes da aprovação de ADR de Fase 0).
3. **Lacunas de contrato/segurança operacional**: idempotência de ajuste de estoque não exigida na borda HTTP; auditoria admin incompleta; falta rate limiting/hardening; erros manuais inconsistentes.
4. **Mojibake/encoding** em README e UI pt-BR (web/desktop), afetando UX e qualidade.
5. **Ausência de ADRs anteriores** (corrigida por este conjunto, sujeita a aprovação).

## Inventário por fase (estado observado)

### Fase 0 — Fundação (presente)

- Monorepo pnpm/Turbo/workspaces, scripts raiz, Node >=24, pnpm 12.
- API Fastify + Zod + Drizzle + better-auth; health check; CORS; cookies; logger.
- Env validada no boot (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DATABASE_URL`, `CORS_ORIGINS` etc.).
- better-auth: Drizzle adapter, `admin` (defaultRole customer/adminRoles admin), `bearer`, `/v1/auth`, UUID v7 no runtime.
- Guards por sessão/permissão (`requireSession`, `requireStaff`, `requirePermission`).
- Contratos de acesso/permissão e erro RFC 9457 (`code`, `traceId`, `errors[]`).
- DB Postgres 18, UUID v7, `timestamptz` em tabelas de negócio, dinheiro em centavos `bigint`, FKs/índices/constraints, triggers `updated_at`, audit log append-only, idempotency keys.
- CI: format/lint/check-types/test/build + migrations apply + drift check.
- Desktop: login Bearer, sessão no cofre do SO via Tauri/Rust, dashboard.
- Web: shell Next.js.

### Fase 1 — Catálogo/estoque (parcialmente presente)

- DB: categorias, marcas, produtos, variantes, imagens, opções/valores de opção, vínculos variante-opção, depósitos, `stock_levels`, `stock_movements` (append-only), `stock_reservations` (tabela preparada; sem fluxo completo).
- API admin: CRUD categorias/marcas/produtos/variantes; listagem/ajuste de estoque; criação/atualização/listagem de depósitos.
- Desktop: telas de produtos e estoque (saldos/movimentos/ajuste manual/criação de depósito).
- Contratos Zod para catálogo/estoque.

### Fase 2 — Vitrine (parcialmente presente)

- API store: listagem pública de categorias/produtos, detalhe por slug, carrinho guest/auth, add/update/remove item, merge guest->customer.
- DB: `carts`/`cart_items` com constraints e índices.
- Web: home com busca/filtro/ordem, detalhe de produto, carrinho, proxy API routes para cookie/cart.
- Contratos Zod para storefront/cart.

### Fora das fases 0-2 (não implementado, conforme esperado)

- Checkout/pedido/pagamento, reserva de estoque no checkout, webhooks de pagamento, cancelamento/reembolso, perfil/endereço do cliente, administração de usuários, auditoria completa, 2FA staff, E2E, observabilidade madura.

## Avaliação consolidada

| Área                          | Status                       | Observação                                                                                                   |
| ----------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Fase 0 fundação               | **Parcialmente aceitável**   | Base existe; faltam testes/controles mínimos do AGENTS.                                                      |
| Fase 1 catálogo/estoque       | **Parcial (não homologada)** | Funcionalidade base existe; faltam regras de auditoria/idempotência/concorrência/testes.                     |
| Fase 2 vitrine/carrinho       | **Parcial (não homologada)** | Fluxo base existe; faltam robustez de sessão/carrinho, testes, tratamento de erros e decisões de UX/estoque. |
| Prontidão para Fase 3 (venda) | **Bloqueada**                | Depende de correções 0-2 e ADRs aprovadas.                                                                   |

## Achados transversais (bloqueadores)

1. **Testes insuficientes (AGENTS).**
   - Atual: unit/smoke (API 5 arquivos, contracts 1, desktop 2). Sem DB real/Testcontainers, sem matriz authz para todas as rotas admin, sem concorrência de estoque, sem Playwright, sem testes web.
   - Impacto: não comprova guards, transações, constraints, idempotência, CORS/cookies/sessão, nem fluxos reais.

2. **Autorização sem matriz automatizada.**
   - Rotas admin existentes: `/v1/admin/reports/overview`, categorias/marcas/produtos/variantes (read/create/update/archive), depósitos (read/create/update), stock levels/movements (read), stock adjustments (adjust).
   - Falta teste por rota/papel/permissão (401/403/200).

3. **Escopo adiantado sem baseline aprovado.**
   - Código de Fase 1/2 já está no `main` local/base revisada. Necessária decisão: aceitar baseline retroativa com dívida técnica controlada, ou congelar avanço até saneamento.

4. **Idempotência de ajuste de estoque incompleta.**
   - `POST /v1/admin/stock-adjustments` não exige `Idempotency-Key`; serviço aceita `idempotencyKey` opcional. AGENTS exige idempotência em ajuste de estoque.
   - Replay retorna payload salvo, mas rota sempre responde `201`; sem contrato explícito de replay/conflict TTL/tamanho da chave.

5. **Mojibake/encoding em UI/README.**
   - `README.md` e várias telas/strings pt-BR (desktop/web) com caracteres corrompidos.
   - Impacto: produto não apresentável; risco de regressão ao editar arquivos.

6. **Tratamento de erro inconsistente em bordas web/store.**
   - `storefrontRoutes` monta 401 manual para merge sem sessão (formato quase compatível, mas fora do helper padrão).
   - Proxies web (`apps/web/src/app/api/cart/*`) repassam corpo como texto sem garantir shape de problem details em falhas de rede/upstream.

## Achados transversais (altos/médios)

7. **Auditoria incompleta para ações admin.** Apenas ajuste de estoque grava `audit_logs`. CRUD de catálogo/depósito e futuras ações admin não registram auditoria.
8. **Sem rate limiting/hardening específico.** Login/dependência de better-auth ok, mas sem política explícita de brute force/rate limit para auth e endpoints sensíveis.
9. **Sem observabilidade mínima operacional.** Sem health de dependência DB, métricas, timeout policy documentada, runbook.
10. **Desktop/web sem testes de fluxo crítico.** Web sem `test`; desktop sem teste de sessão/cofre/guards de rota.
11. **Drift de disciplina gerada/DB.** `schema/auth.ts` é gerado (correto) com convenções diferentes das tabelas de negócio; há trigger + `$onUpdate` em `updated_at` (redundante, porém inofensivo). Deve ser documentado.
12. **`users.role` textual no schema gerado + CHECK SQL.** Funciona, mas depende de migration custom; exige cuidado em regeneração do auth schema.

## Questões que exigem decisão

- **Q1 (baseline):** aceitar Fases 1/2 como baseline retroativa "não homologada" ou congelar novas features até saneamento? R: Congela novas features até saneamento.
- **Q2 (gate de avanço):** Fase 3 só inicia após integração Postgres + matriz authz + concorrência estoque + correção de idempotência + encoding? R: Sim, após integração do Postgres.
- **Q3 (idempotência):** `Idempotency-Key` obrigatório para ajuste de estoque? formato máximo? replay 200/201/409? TTL? R: 409, TTL 5 a 15 minutos.
- **Q4 (auditoria):** tornar auditoria obrigatória para todo CRUD admin mutável antes da Fase 3? R: Sim
- **Q5 (contrato de erro):** padronizar todos os handlers/proxies para RFC 9457 (incluindo bordas Next.js)? R: Sim, padronize os handlers em RFC 9457.
- **Q6 (estoque no carrinho):** carrinho pode aceitar item sem estoque (apenas warning) ou deve validar disponibilidade na adição? (recomendado: validar regra de negócio na API com política explícita). R: Não, sem produto, não vai para carrinho. Valide regra de negócio na API.

## Critério de aceite para considerar Fases 0-2 saneadas

- ADRs 0001-0003 aprovadas.
- Testes de integração API + Postgres real/Testcontainers em CI.
- Matriz de autorização automatizada cobrindo 100% das rotas `/v1/admin/*`.
- Teste de concorrência da última unidade de estoque.
- Política de idempotência de ajuste implementada e testada.
- Fluxos críticos web/desktop cobertos (mínimo smoke/e2e definido).
- Sem mojibake em README/UI.
- Auditoria/admin hardening mínimos definidos para ações mutáveis.

## Decisão requerida

Aprovar este conjunto de ADRs como baseline de revisão das Fases 0-2 e autorizar apenas trabalho de saneamento corretivo (sem Fase 3) até cumprir o critério de aceite.

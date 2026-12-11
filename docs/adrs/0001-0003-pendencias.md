# Pendências das ADRs 0001-0003 (validação)

- Data da validação: 2026-12-11
- Branch validada: `feat/adr`
- Commit validado: `c8d2598` (`test: add API integration matrix and Playwright E2E coverage`)
- Base: `docs/adrs/0001-phase-0-foundation-review.md`, `docs/adrs/0002-phase-1-catalog-stock-review.md`, `docs/adrs/0003-phase-2-storefront-cart-review.md` + inspeção do código atual
- Escopo: saneamento das Fases 0-2 (sem Fase 3)

## Validação executada

Comandos executados nesta validação:

```sh
pnpm format:check
pnpm lint
pnpm check-types
pnpm test
pnpm build
pnpm --filter @varejao-store/api test:integration
pnpm --filter @varejao-store/web test:e2e
pnpm --filter @varejao-store/desktop test:e2e
```

Resultados:

- `format:check`, `lint`, `check-types` e `build`: OK.
- `pnpm test`: API 31 testes, contracts 8, desktop 11.
- Integração: 99 testes em 2 arquivos, com Postgres 18 real e better-auth real.
- E2E web: 2 testes (smoke de home e carrinho vazio).
- E2E desktop: 3 testes (smoke de login, validação local e login real + dashboard).
- O container Postgres local foi removido após a validação.

O commit validado adicionou a matriz de autorização, o teste de concorrência de estoque, os smoke/E2E de web/desktop, os jobs de integração/E2E no CI e a documentação de `TEST_DATABASE_URL`.

## ADR 0001 — Revisão integrada das Fases 0, 1 e 2 (transversal)

| Item                                                                                       | Status                               | Evidência / detalhe                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Testes insuficientes (integração Postgres, matriz authz, concorrência, E2E, testes web) | **Parcial**                          | Integração real com Postgres 18, matriz admin, concorrência da última unidade e E2E smoke existem e rodam no CI. Faltam integração de catálogo/estoque além de authz/concorrência, integração de vitrine/carrinho, testes unitários web e E2E do fluxo crítico completo.                                                        |
| 2. Autorização sem matriz automatizada por rota `/v1/admin/*`                              | **Resolvido**                        | 27/27 rotas cobertas com 401 sem sessão, 403 para `customer`, 403 para staff sem a permissão e sucesso com `admin`. Refinamento pendente: casos positivos para `sales`/`stock_clerk` nas rotas permitidas.                                                                                                                      |
| 3. Escopo adiantado sem baseline aprovado                                                  | **Parcial**                          | ADRs 0001-0003 existem e estão aprovadas; o baseline continua “não homologado” até cumprir os critérios de aceite. A Fase 3 segue bloqueada pelas próprias ADRs.                                                                                                                                                                |
| 4. Idempotência de ajuste de estoque incompleta                                            | **Resolvido no código e nos testes** | `POST /v1/admin/stock-adjustments` exige `Idempotency-Key` (1-128), replay retorna `200` + `Idempotency-Replayed: true`, conflito/uso concorrente retorna `409` e o TTL é de 15 minutos. Testes de replay e concorrência com DB real passam. Pendente: contrato formal/OpenAPI e testes de chave expirada e payload divergente. |
| 5. Mojibake/encoding em UI/README                                                          | **Resolvido**                        | Varredura byte a byte em `apps/web`, `apps/desktop`, `apps/api`, `packages/contracts`, `README.md`, `AGENTS.md` e `.env.example` não encontrou `U+FFFD` nem sequências de mojibake.                                                                                                                                             |
| 6. Tratamento de erro inconsistente em bordas web/store                                    | **Parcial**                          | A API usa `unauthenticated()` e Problem Details RFC 9457. Os proxies web agora convertem falha de rede em `503` problem details. Ainda repassam corpo/content-type do upstream sem timeout nem validação de JSON, e usam `type: about:blank` em vez do padrão da API.                                                           |
| 7. Auditoria incompleta para ações admin                                                   | **Parcial**                          | Ajuste de estoque e criação/atualização de depósito gravam `audit_logs`. CRUD de categoria, marca, produto e variante continua sem auditoria.                                                                                                                                                                                   |
| 8. Rate limiting/hardening específico                                                      | **Pendente**                         | Nenhum rate limit para auth, rotas admin, carrinho ou storefront.                                                                                                                                                                                                                                                               |
| 9. Observabilidade mínima operacional                                                      | **Pendente**                         | `/v1/health` é estático; não verifica o DB, não há métricas, timeout policy documentada ou runbook.                                                                                                                                                                                                                             |
| 10. Desktop/web sem testes de fluxo crítico                                                | **Parcial**                          | Web tem smoke de home/carrinho; desktop tem smoke + login real + dashboard. Faltam fluxo de carrinho na web e testes de sessão/cofre/guards de rota no desktop.                                                                                                                                                                 |
| 11. Drift de disciplina gerada/DB (`auth.ts`, `updated_at` trigger + `$onUpdate`)          | **Parcial**                          | `AGENTS.md` documenta a geração do schema auth, UUID, timestamps, triggers e CHECK. A redundância trigger + `$onUpdate` ainda não está documentada explicitamente.                                                                                                                                                              |
| 12. `users.role` textual + CHECK SQL                                                       | **Risco controlado**                 | Documentado no `AGENTS.md`; o risco permanece a cada `auth:generate`.                                                                                                                                                                                                                                                           |

## ADR 0002 — Revisão da Fase 1 (Catálogo e Estoque)

### Bloqueadores

- **P1-B1. Idempotência de ajuste (resolvido, com pendências contratuais).**
  - Rota exige `Idempotency-Key`; replay retorna `200` com header; conflito/uso concorrente retorna `409`; TTL de 15 minutos.
  - Coberto por teste unitário de rota e por integração real (replay + concorrência).
  - Pendente: contrato formal/documentado (formato, hash, semântica de expiração) e testes de chave expirada e payload divergente.
- **P1-B2. Concorrência da última unidade de estoque (resolvido).**
  - Teste real garante `[201, 409]`, saldo final `0` e uma única movimentação.
- **P1-B3. Testes de integração de catálogo/estoque (parcial).**
  - A matriz exercita create/update/archive de categoria, marca, produto, variante e depósito, mas apenas valida status code.
  - Faltam testes reais de constraints SQL, transações, mapeamento PG→problema, paginação por cursor, soft delete, conflito de versão e depósito inativo.
- **P1-B4. Matriz de autorização admin (resolvido).**
  - 27/27 rotas cobertas. Refinamento: sucesso positivo apenas com `admin`; faltam casos positivos por papel (`sales`, `stock_clerk`).

### Achados altos

- **Auditoria de catálogo/depósitos (parcial).** Depósitos auditam; criar/editar/arquivar categoria, marca, produto e variante não gera `audit_logs`.
- **Controle de concorrência (pendente).** Produto exige `version` no body, mas não suporta `If-Match`; categorias, marcas, variantes e depósitos não têm versionamento otimista.
- **Semântica de arquivamento/status (pendente).** Produto arquiva com `deletedAt + status='archived'`; categoria/marca/variante usam `deletedAt + isActive=false`. A decisão P1-Q5 (“manter `archived` em vez de `deletedAt`”) não foi implementada.
- **Endpoint/UX de estoque expõe IDs crus (pendente).** `stock-levels`/`stock-movements` não enriquecem com SKU/nome do produto/depósito.
- **Criação de depósito ignora sessão (resolvido).** `actorId` e IP são capturados e registrados na auditoria.

### Achados médios

- **Paginação/cursor com semântica confusa (pendente).** `listStockLevels` ordena por `updatedAt`, mas o payload do cursor usa o campo `createdAt`.
- **Regras para depósito inativo (parcial).** Ajuste bloqueia depósito inativo; falta política para leitura, relatórios e desativação com saldo/reserva.
- **Validações de domínio mínimas (pendente).** Moeda valida apenas tamanho 3; sem teto de preço/custo; sem proteção explícita contra ciclo de categoria.
- **Imagens/opções de variante (pendente).** A decisão P1-Q6 determina que entram na Fase 1; ainda não há rotas admin nem contratos para gerenciá-las.
- **`stock_reservations` sem fluxo (pendente de explicitação).** Tabela existe sem rotas/serviço/expiração; precisa ser documentada como preparação no baseline.

### Critério de aceite da Fase 1

**Não atendido integralmente.** Cobertura de integração parcial, auditoria de catálogo ausente, versionamento/`If-Match` e política de arquivamento pendentes, e imagens/opções ainda não implementadas.

## ADR 0003 — Revisão da Fase 2 (Vitrine e Carrinho)

### Bloqueadores

- **P2-B1. Testes de integração/E2E da vitrine/carrinho (parcial).**
  - Existem smoke de home e carrinho vazio, mas falta o fluxo listar → detalhe → adicionar → atualizar → remover → merge após login.
  - Não há integração real de carrinho/merge com Postgres, cookies, sessão e constraints.
- **P2-B2. Contrato de merge/autenticação (parcial).**
  - Resolvido: `/v1/store/cart/merge` usa `unauthenticated()` e o proxy `POST /api/cart` retorna `200` com carrinho (P2-Q4).
  - Pendente: o merge é disparado por `CartMergeOnMount` no client, não no auth hook como decidido em P2-Q2.
- **P2-B3. Disponibilidade/preço no carrinho (resolvido na API; parcial na UI).**
  - Add/update/merge bloqueiam produto indisponível e limitam a quantidade disponível, retornando `409` quando excede.
  - Pendente: a UI ainda não revalida nem comunica mudanças de preço/indisponibilidade no carregamento.
- **P2-B4. Robustez dos proxies web (parcial).**
  - Falha de rede agora retorna `503` problem details.
  - Pendente: timeout, validação de JSON/content-type, garantia de Problem Details para respostas inesperadas e testes dos proxies.

### Achados altos

- **Casts `as never` (pendente).** `storefront/routes.ts` ainda usa `app.auth as never` e `request as never`.
- **Expiração/limpeza de carrinho (pendente).** `CART_TTL_DAYS = 30` para guest e logado, sem rotina de limpeza. P2-Q5 pede 24-72 horas para visitantes, 7-30 dias para logados e batch diário/semanal.
- **`process.env.NODE_ENV` no domínio (resolvido).** O cookie seguro agora usa `app.config.NODE_ENV` via `createCartCookieOptions`.
- **Truncamento silencioso no merge (parcial).** A API retorna `adjustments` estruturados (P2-Q3), mas a web não exibe esses ajustes ao usuário.
- **Ausência de proteção anti-abuso (pendente).** Sem rate limiting para carrinho/storefront.

### Achados médios

- **Catálogo storefront com N+1/busca pesada (pendente).** Listagem faz consultas adicionais por página e usa `ilike '%term%'` sem índice/estratégia de escala.
- **Imagens placeholder (decidido).** P2-Q6 aceita placeholder por enquanto; nenhuma ação imediata até definição de storage/CDN.
- **UX de erro parcial no web (parcial).** Componentes exibem `detail`/`errors[0].message`, mas não distinguem 401/409/422 por `code` RFC 9457.
- **Paginação/ordenação sem teste ponta a ponta (pendente).** Falta integração real cobrindo sort/cursor inválido no storefront.
- **Revalidação de indisponibilidade (parcial).** A API calcula `isAvailable`/`availableQuantity` no carregamento; falta política explícita de revalidação/checkout.

### Critério de aceite da Fase 2

**Não atendido integralmente.** Fluxo crítico sem E2E completo, merge não está no auth hook, erros dos proxies ainda não são padronizados ponta a ponta e há dívida de tipagem/expiração.

## Decisões registradas nas ADRs

As perguntas abaixo já foram respondidas nas ADRs e não estão mais em aberto; a coluna de status reflete a implementação atual.

### ADR 0001

| Decisão                | Resposta                                                                             | Status                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Q1 baseline            | Congelar novas features até saneamento                                               | **Parcial** — Fase 3 segue bloqueada; baseline não homologado                           |
| Q2 gate da Fase 3      | Só inicia após integração Postgres + matriz + concorrência + idempotência + encoding | **Parcial** — itens técnicos resolvidos; critérios de auditoria/hardening ainda abertos |
| Q3 idempotência        | `409`, TTL de 5 a 15 minutos                                                         | **Resolvido** — TTL de 15 minutos, replay 200 e conflito 409                            |
| Q4 auditoria           | Obrigatória para todo CRUD admin mutável antes da Fase 3                             | **Pendente** — catálogo ainda sem auditoria                                             |
| Q5 contrato de erro    | Padronizar handlers/proxies em RFC 9457                                              | **Parcial** — API OK; proxies web incompletos                                           |
| Q6 estoque no carrinho | Bloquear produto sem estoque na API                                                  | **Resolvido** — add/update/merge validam disponibilidade                                |

### ADR 0002

| Decisão                              | Resposta                                | Status                                        |
| ------------------------------------ | --------------------------------------- | --------------------------------------------- |
| P1-Q1 `Idempotency-Key` obrigatório  | Sim                                     | **Resolvido**                                 |
| P1-Q2 contrato de replay             | `200` com header                        | **Resolvido**                                 |
| P1-Q3 auditoria de catálogo/depósito | Sim                                     | **Parcial** — depósitos auditam; catálogo não |
| P1-Q4 `If-Match`                     | Sim                                     | **Pendente**                                  |
| P1-Q5 `archived` vs `deletedAt`      | Manter `archived` em vez de `deletedAt` | **Pendente**                                  |
| P1-Q6 imagens/opções                 | Entram na Fase 1                        | **Pendente**                                  |

### ADR 0003

| Decisão                         | Resposta                                              | Status                                                |
| ------------------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| P2-Q1 bloquear item sem estoque | Sim                                                   | **Resolvido na API**                                  |
| P2-Q2 merge no login            | Automático no auth hook                               | **Pendente** — hoje via `CartMergeOnMount`            |
| P2-Q3 truncamento no merge      | Aviso estruturado                                     | **Parcial** — API retorna `adjustments`; UI não exibe |
| P2-Q4 `POST /api/cart`          | `200` com carrinho                                    | **Resolvido**                                         |
| P2-Q5 expiração/limpeza         | Guest 24-72 h; logado 7-30 dias; batch diário/semanal | **Pendente** — TTL único de 30 dias, sem limpeza      |
| P2-Q6 imagens reais             | Manter placeholder por enquanto                       | **Decidido** — sem ação imediata                      |

## Critério de aceite para considerar Fases 0-2 saneadas (status)

- ADRs 0001-0003 aprovadas: **OK**.
- Testes de integração API + Postgres real em CI: **PARCIAL** — existem, mas cobrem authz/concorrência, não todos os fluxos de catálogo/estoque e vitrine/carrinho.
- Matriz de autorização automatizada cobrindo 100% das rotas `/v1/admin/*`: **OK**.
- Teste de concorrência da última unidade de estoque: **OK**.
- Política de idempotência de ajuste implementada e testada: **OK** — falta apenas contrato formal e casos de expiração/hash divergente.
- Fluxos críticos web/desktop cobertos (smoke/E2E): **PARCIAL** — smoke e login OK; fluxo de carrinho e sessão/cofre/guards pendentes.
- Sem mojibake em README/UI: **OK**.
- Auditoria/admin hardening mínimos definidos para ações mutáveis: **NÃO** — auditoria de catálogo, rate limiting e observabilidade pendentes.

## Pendências prioritárias

1. Auditoria de catálogo (categoria, marca, produto e variante).
2. `If-Match`/versionamento e política única de `archived` vs `deletedAt`.
3. Rotas e contratos de imagens/opções de variante.
4. Integração real de catálogo/estoque e vitrine/carrinho além da matriz/concorrência.
5. E2E do fluxo crítico da web: listar, detalhar, adicionar, atualizar, remover e mergear carrinho.
6. Merge guest→customer no auth hook e exibição dos `adjustments` na UI.
7. Expiração/limpeza de carrinho com TTL segmentado e rotina batch.
8. Rate limiting e observabilidade mínima (health com DB, métricas, timeouts, runbook).
9. RFC 9457 ponta a ponta nos proxies web (timeout, JSON inválido, upstream e testes).
10. Testes de contrato/erro: chave idempotente expirada, payload divergente e casos positivos por papel.
11. Dívidas médias: cursor `createdAt`/`updatedAt`, enriquecimento de estoque, depósito inativo, limites de preço/moeda/ciclo de categoria, casts `as never`, documentação de `stock_reservations` e do drift de `auth.ts`.

## Conclusão

O commit `c8d2598` resolveu três bloqueadores importantes das ADRs: **matriz completa de autorização**, **concorrência da última unidade** e **idempotência testada**, além de **encoding**, **smoke E2E** e **jobs de CI**. A Fase 3 continua corretamente bloqueada: ainda faltam auditoria de catálogo, versionamento/arquivamento, imagens/opções, cobertura de integração/E2E dos fluxos completos, merge no auth hook, rate limiting/observabilidade e expiração de carrinho.

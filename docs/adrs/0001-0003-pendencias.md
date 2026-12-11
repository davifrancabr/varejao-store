# Pendências das ADRs 0001-0003 (validação)

- Data da validação: 2026-12-11
- Branch validada: `feat/adr` (working tree limpo no momento da validação)
- Commits recentes considerados: `d611b0f`, `9b283d2`, `75e3b14`, `7a4144c`
- Base: `docs/adrs/0001-phase-0-foundation-review.md`, `docs/adrs/0002-phase-1-catalog-stock-review.md`, `docs/adrs/0003-phase-2-storefront-cart-review.md` + inspeção do código atual
- Escopo: saneamento das Fases 0-2 (sem Fase 3)

## Observação sobre validação executada

- Não foram executados checks/build/testes nesta validação (análise de código/estado).
- Últimos checks registrados no contexto anterior: `pnpm --filter @varejao-store/api check-types` e `pnpm --filter @varejao-store/api test` (6 arquivos, 31 testes) após o ajuste de idempotência de estoque.

## ADR 0001 — Revisão integrada das Fases 0, 1 e 2 (transversal)

| Item                                                                                                                    | Status                              | Evidência / detalhe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Testes insuficientes (integração Postgres/Testcontainers, matriz authz admin, concorrência estoque, E2E, testes web) | **Pendente**                        | `apps/api/test/*` possui 6 testes unitários/smoke mockados (`app`, `env`, `pagination`, `problem-details`, `stock-routes`, `storefront-routes`). Não há suíte de integração com DB real/Testcontainers nem Playwright. `apps/web` não possui script `test`. CI (`.github/workflows/ci.yml`) executa format/lint/check-types/test/build e aplica migrations em Postgres 18, mas não executa testes de integração/E2E.                                                                                                                                                           |
| 2. Autorização sem matriz automatizada por rota `/v1/admin/*`                                                           | **Pendente**                        | Guards existem nas rotas, mas não há matriz automatizada 401/403/200 por rota/papel/permissão. Rotas admin atuais incluem categorias/marcas/produtos/variantes, warehouses/stock-levels/stock-movements/stock-adjustments e `reports/overview`.                                                                                                                                                                                                                                                                                                                                |
| 3. Escopo adiantado sem baseline aprovado                                                                               | **Parcialmente resolvido**          | ADRs 0001-0003 existem e estão marcadas como aprovadas (`7a4144c`). O baseline, porém, continua "não homologado" até cumprir os critérios de saneamento; a Fase 3 segue bloqueada pelas próprias ADRs.                                                                                                                                                                                                                                                                                                                                                                         |
| 4. Idempotência de ajuste de estoque incompleta                                                                         | **Parcialmente resolvido**          | Resolvido no código: `POST /v1/admin/stock-adjustments` exige `Idempotency-Key` (1-128), replay retorna `200` + `Idempotency-Replayed: true`, conflito de hash/uso retorna `409` (`apps/api/src/modules/stock/routes.ts`, `apps/api/src/modules/stock/stock-service.ts`), CORS expõe header (`apps/api/src/app.ts`) e há teste de rota mockado (`apps/api/test/stock-routes.test.ts`). Pendente: contrato formal/documentado (TTL, formato além de tamanho, semântica final aprovada), teste de conflito/replay com DB real e prova de concorrência/duplicidade em integração. |
| 5. Mojibake/encoding em UI/README                                                                                       | **Pendente**                        | Ainda há strings corrompidas em UI web (ex.: `apps/web/src/components/cart-item-controls.tsx`: "Nǜo foi poss��vel..."; `apps/web/src/components/add-to-cart-form.tsx`: "Varia��ǜo", "indispon��vel", "dispon��vel(is)"). A ADR também cita README; exige varredura/correção completa.                                                                                                                                                                                                                                                                                          |
| 6. Tratamento de erro inconsistente em bordas web/store                                                                 | **Parcialmente resolvido**          | API: merge sem sessão agora usa `unauthenticated()` (`apps/api/src/modules/storefront/routes.ts`). Pendente: proxies web (`apps/web/src/app/api/cart/route.ts`, `apps/web/src/app/api/cart/items/route.ts`, `apps/web/src/app/api/cart/items/[variantId]/route.ts`) repassam corpo/headers sem tratamento de falha de rede/upstream/JSON inválido e sem garantir Problem Details.                                                                                                                                                                                              |
| 7. Auditoria incompleta para ações admin                                                                                | **Pendente**                        | `audit_logs` só é gravado no ajuste de estoque (`apps/api/src/modules/stock/stock-service.ts`). CRUD de catálogo/depósitos não audita.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 8. Rate limiting/hardening específico                                                                                   | **Pendente**                        | Nenhum rate limit/hardening específico encontrado em API/web para auth/endpoints sensíveis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 9. Observabilidade mínima operacional                                                                                   | **Pendente**                        | Sem health de dependência DB, métricas, timeout policy/runbook evidentes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 10. Desktop/web sem testes de fluxo crítico                                                                             | **Pendente**                        | Web sem testes; desktop possui apenas testes unitários existentes (sem fluxo de sessão/cofre/guards).                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 11. Drift de disciplina gerada/DB (`auth.ts`, `updated_at` trigger + `$onUpdate`)                                       | **Pendente (documentação/decisão)** | Ainda depende de documentação/aceite explícito; não bloqueia execução, mas segue como dívida conhecida.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 12. `users.role` textual + CHECK SQL                                                                                    | **Pendente (risco controlado)**     | Modelo atual permanece; requer cuidado contínuo ao regenerar schema auth.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## ADR 0002 — Revisão da Fase 1 (Catálogo e Estoque)

### Bloqueadores

- **P1-B1. Idempotência de ajuste não atende ao contrato operacional esperado (parcialmente resolvido).**
  - Resolvido: rota exige `Idempotency-Key`; replay retorna `200` com `Idempotency-Replayed: true`; conflito de hash/uso retorna `409`; teste de rota mockado adicionado.
  - Pendente: contrato formal/documentado (TTL, formato além de tamanho, semântica final aprovada), teste de conflito/replay com DB real e prova de concorrência/duplicidade em integração. Decisões abertas: P1-Q1/P1-Q2.
- **P1-B2. Falta teste de concorrência da última unidade de estoque (pendente).**
  - Ajuste usa lock de linha em `stock_levels`, mas não há prova automatizada.
- **P1-B3. Sem testes de integração para catálogo/estoque (pendente).**
  - Não valida constraints SQL reais, transações, mapeamento de erros PG->problema, paginação cursor, soft delete, version conflict.
- **P1-B4. Matriz de autorização admin ausente para todas as rotas de catálogo/estoque (pendente).**
  - Permissões mapeadas, porém sem testes por endpoint/papel (401/403/200).

### Achados altos

- **Auditoria incompleta no catálogo/depósitos (pendente).** Apenas `stock.adjusted` gera `audit_logs`; criar/editar/arquivar categoria/marca/produto/variante e criar/editar depósito não geram auditoria.
- **Controle de concorrência limitado ao produto e via body `version` (pendente).** Produto exige `version` no body, mas não suporta `If-Match`; categorias/marcas/variantes/depósitos não têm versionamento otimista.
- **Semântica de arquivamento/status inconsistente (pendente).** `archived` vs `deletedAt`/reativação sem política explícita.
- **Endpoint/UX de estoque expõe IDs crus e depende de busca manual (pendente).** API de stock levels/movements não enriquece com SKU/nome do produto/depósito.
- **Criação de depósito ignora sessão após autorização (pendente).** `void session;` em `adminStockRoutes` (sinaliza ausência de auditoria/ator).

### Achados médios

- **Paginação/cursor com semântica confusa (pendente).** `stock-service.listStockLevels` ordena por `updatedAt`, mas cursor usa campo/semântica ambígua (`createdAt`/payload).
- **Regras de negócio faltantes para depósito inativo (pendente).** Ajuste bloqueia depósito inativo, mas falta política para leitura/relatórios/transições/desativação com saldo/reserva.
- **Validações de domínio ainda mínimas (pendente).** Moeda apenas tamanho 3; sem teto explícito para preço/custos; risco de ciclos de categoria em evoluções futuras.
- **Modelo de imagens/opções incompleto para catálogo vendável completo (pendente/decisão).** Tabelas existem, mas sem rotas admin para gerenciá-las; storefront mapeia imagem por `storage_key` para `/images/...` (placeholder).
- **`stock_reservations` criada sem fluxo (pendente de explicitação).** Tabela existe sem rotas/serviço/expiração; aceitável apenas se documentado como preparação.

## ADR 0003 — Revisão da Fase 2 (Vitrine e Carrinho)

### Bloqueadores

- **P2-B1. Sem testes de integração/E2E do fluxo de vitrine/carrinho (pendente).**
  - Teste atual de storefront usa mocks; não valida SQL, cookies reais, CORS, sessão, merge com banco, constraints. Web sem testes/E2E.
- **P2-B2. Contrato de merge/autenticação inconsistente (parcialmente resolvido).**
  - Resolvido: `/v1/store/cart/merge` retorna 401 via `unauthenticated()`.
  - Pendente: política de merge automático pós-login (ou contrato explícito) e contrato do proxy web `POST /api/cart` quando sem sessão (hoje retorna `204`).
- **P2-B3. Política de disponibilidade/preço no carrinho não definida (pendente).**
  - `addCartItem` valida produto/variante ativos/publicados, mas não bloqueia por disponibilidade de estoque; item esgotado pode ser adicionado (UI avisa, API aceita). Merge/update não aplicam política explícita.
- **P2-B4. Falta validação de robustez em bordas web/proxies (pendente).**
  - Proxies repassam `response.text()`/content-type; sem tratamento para falha de rede, timeout, upstream indisponível, body vazio/JSON inválido, nem garantia de Problem Details RFC 9457.

### Achados altos

- **Sessão/carrinho com tipagens forçadas e acoplamento frágil (pendente).** `storefront/routes.ts` usa `as never` para auth/request.
- **Carrinho guest sem higienização/expiração operacional (pendente).** `expires_at` é setado (30 dias), mas não há job/rotina de expiração/limpeza.
- **Uso de `process.env.NODE_ENV` direto no domínio de carrinho (pendente).** Cookie `secure` definido por `process.env.NODE_ENV` em `cart-service.ts`, não por env validada/config centralizada.
- **Merge silencioso pode mascarar conflito de quantidade (pendente).** `mergeGuestCartIntoCustomer` limita quantidade com `Math.min(99, ...)` sem informar o usuário.
- **Ausência de proteção anti-abuso (pendente).** Sem rate limiting para endpoints de carrinho/storefront.

### Achados médios

- **Catálogo storefront com N+1/consultas pesadas em listagem (pendente).** Busca usa `ilike '%term%'` sem estratégia de índice/escala testada.
- **Imagens são placeholder por convenção de path (pendente/decisão).** `storage_key` -> `/images/...`; sem pipeline de upload/CDN/validação.
- **Acessibilidade/UX de erro parcial no web (pendente).** Mensagens genéricas; UI não distingue 401/409/422/códigos RFC 9457.
- **Sem contrato de ordenação/paginação estável testado ponta a ponta (pendente).** Falta teste de integração com DB real cobrindo sort/cursor inválido.
- **Falta de política para produtos indisponíveis no carrinho (pendente).** API retorna `isAvailable`/`availableQuantity`, mas não há regra de revalidação automática no carregamento/checkout.

## Questões de decisão ainda abertas

### ADR 0001

- **Q1 (baseline):** aceitar Fases 1/2 como baseline retroativa "não homologada" ou congelar novas features até saneamento?
- **Q2 (gate de avanço):** Fase 3 só inicia após integração Postgres + matriz authz + concorrência estoque + correção de idempotência + encoding?
- **Q3 (idempotência):** `Idempotency-Key` obrigatório para ajuste de estoque? formato máximo? replay 200/201/409? TTL?
- **Q4 (auditoria):** tornar auditoria obrigatória para todo CRUD admin mutável antes da Fase 3?
- **Q5 (contrato de erro):** padronizar todos os handlers/proxies para RFC 9457 (incluindo bordas Next.js)?
- **Q6 (estoque no carrinho):** carrinho pode aceitar item sem estoque (apenas warning) ou deve validar disponibilidade na adição?

### ADR 0002

- **P1-Q1:** Exigir `Idempotency-Key` obrigatório em `POST /v1/admin/stock-adjustments` já no saneamento da Fase 1?
- **P1-Q2:** Qual o contrato de replay idempotente (mesmo status 201, ou 200 com header `Idempotent-Replay`)?
- **P1-Q3:** Adicionar auditoria para todas mutações admin de catálogo/depósito agora?
- **P1-Q4:** Adotar `If-Match` (além de `version` no body) para updates concorrentes?
- **P1-Q5:** Como tratar `archived` vs `deletedAt` (fonte única de verdade)?
- **P1-Q6:** Imagens/opções de variante entram no saneamento da Fase 1 ou ficam para fase posterior?

### ADR 0003

- **P2-Q1:** O carrinho deve bloquear adição quando `availableQuantity <= 0`? (recomendado: sim, com erro de negócio claro).
- **P2-Q2:** O merge guest->customer deve ocorrer automaticamente no login da web? Onde (API auth hook, callback web, endpoint dedicado)?
- **P2-Q3:** Como comunicar truncamento de quantidade no merge (erro 409, aviso estruturado, ou `adjustedItems` no payload)?
- **P2-Q4:** O endpoint `POST /api/cart` (proxy de merge) deve retornar 204, 200 com cart, ou 401 problem details quando sem sessão?
- **P2-Q5:** Quais SLAs de expiração/limpeza de carrinho/reserva serão adotados antes da Fase 3?
- **P2-Q6:** A Fase 2 exige suporte a imagens reais (upload/storage) ou placeholder é aceito até fase posterior?

## Critério de aceite para considerar Fases 0-2 saneadas (status)

- ADRs 0001-0003 aprovadas: **OK**.
- Testes de integração API + Postgres real/Testcontainers em CI: **NÃO**.
- Matriz de autorização automatizada cobrindo 100% das rotas `/v1/admin/*`: **NÃO**.
- Teste de concorrência da última unidade de estoque: **NÃO**.
- Política de idempotência de ajuste implementada e testada: **PARCIAL** (implementada; falta teste de integração/concorrência e contrato final).
- Fluxos críticos web/desktop cobertos (smoke/e2e): **NÃO**.
- Sem mojibake em README/UI: **NÃO**.
- Auditoria/admin hardening mínimos definidos para ações mutáveis: **NÃO**.

## Conclusão

Os pontos pendentes das ADRs 0001-0003 permanecem majoritariamente abertos. O único bloqueador com avanço concreto no código é a idempotência do ajuste de estoque (parcial). O saneamento ainda não cumpre o critério para liberar a Fase 3.

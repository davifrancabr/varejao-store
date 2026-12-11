# ADR 0002 - Revisão da Fase 1 (Catálogo e Estoque)

- Status: Aprovada (saneamento autorizado; Fase 3 bloqueada até cumprir critérios)
- Data: 2026-12-11
- Decisores: time de engenharia
- Escopo: catálogo (categorias, marcas, produtos, variantes), estoque (depósitos, saldos, movimentos, ajustes), contratos e UI desktop/admin relacionadas.
- Depende de: `0001-phase-0-foundation-review.md`.

## Contexto

A Fase 1 está parcialmente implementada no repositório (schema, rotas admin, serviços, desktop). Esta ADR registra conformidades e gaps antes de homologar a fase.

## Evidências (código)

- DB/migrations: `packages/db/src/schema/catalog.ts`, `packages/db/migrations/0003_catalog_stock.sql`, `0004_catalog_stock_guards.sql`.
- Contratos: `packages/contracts/src/catalog/*`.
- API: `apps/api/src/modules/catalog/*`, `apps/api/src/modules/stock/*`.
- Desktop: `apps/desktop/src/pages/products-page.tsx`, `apps/desktop/src/pages/stock-page.tsx`, `apps/desktop/src/lib/admin-api.ts`.
- Testes: não há testes dedicados de catálogo/estoque além de smoke geral da API.

## Conformidades observadas

- Modelagem base alinhada com AGENTS: `product_variants` como unidade vendável/estocável; `stock_levels` materializado + `stock_movements` ledger.
- Restrições relevantes no DB: preço/custos/dimensões não negativos, `stock_levels.on_hand/reserved >= 0`, `reserved <= on_hand`, `stock_movements.quantity_delta <> 0`, unicidade de slug/SKU/código de depósito.
- `updated_at` coberto por trigger para tabelas mutáveis do catálogo/estoque (migration 0004).
- Ajuste de estoque grava movimento + atualiza saldo + grava `audit_logs` na mesma transação (`stock-service.adjustStock`).
- Soft delete para catálogo (`deleted_at`) e filtro padrão em leituras.
- Concorrência básica no produto com `version` no contrato/serviço (optimistic check).

## Gaps e riscos

### Bloqueadores

1. **Idempotência de ajuste não atende ao contrato operacional esperado.**
   - Rota não exige header `Idempotency-Key` (`apps/api/src/modules/stock/routes.ts`).
   - Serviço aceita chave opcional; sem chave, ajuste pode ser duplicado por retry.
   - Replay retorna corpo salvo, mas endpoint responde sempre `201 Created`.
   - Não há validação de formato/tamanho da chave, TTL de limpeza, nem política documentada de conflito de hash divergente (há 409 no serviço, mas falta teste/contrato HTTP explícito).

2. **Falta teste de concorrência da última unidade de estoque.**
   - AGENTS exige teste de concorrência; inexistente.
   - Ajuste usa lock de linha em `stock_levels` (bom), mas sem prova automatizada.

3. **Sem testes de integração para catálogo/estoque.**
   - Não valida constraints SQL reais, transações, mapeamento de erros PG->problema, paginação cursor, soft delete, version conflict.

4. **Matriz de autorização admin ausente para todas as rotas de catálogo/estoque.**
   - Permissões estão mapeadas (product/stock read/create/update/archive/adjust), porém sem testes por endpoint/papel.

### Altos

5. **Auditoria incompleta no catálogo/depósitos.**
   - Apenas `stock.adjusted` gera `audit_logs`.
   - Criar/editar/arquivar categoria/marca/produto/variante e criar/editar depósito não geram auditoria.
   - AGENTS: mudanças administrativas/auditáveis devem ser rastreáveis; para Fase 4+ será crítico, mas já há dívida na Fase 1.

6. **Controle de concorrência limitado ao produto e via body `version`.**
   - Produto exige `version` no body (ok), mas não suporta `If-Match` (AGENTS recomenda `version` + `If-Match`).
   - Categorias/marcas/variantes/depósitos não têm versionamento otimista.

7. **Semântica de arquivamento/status inconsistente.**
   - `products.status` aceita `archived` e `archiveProduct` seta `deletedAt + status=archived`.
   - Não está explícito se `archived` pode existir sem `deletedAt` (ou vice-versa) e quais transições são válidas.
   - Variantes/brands/categories usam `isActive=false + deletedAt` no archive; regra de "desarquivar" inexistente.

8. **Endpoint/UX de estoque expõe IDs crus e depende de busca manual.**
   - Desktop usa `variantId` (UUID) em tabela de saldos/movimentos; picker existe no ajuste, mas leitura operacional é fraca.
   - API de stock levels/movements não enriquece com SKU/nome do produto/depósito.

9. **Criação de depósito ignora sessão após autorização.**
   - `void session;` em `adminStockRoutes` (ok funcional), mas sinaliza ausência de auditoria/ator.

### Médios

10. **Paginação/cursor com semântica confusa.**
    - `stock-service.listStockLevels` ordena por `updatedAt` mas cursor usa campo `createdAt` no payload (`encodeCursor/decodeCursor` nomeado por createdAt). Funciona, mas ambíguo.

11. **Regras de negócio faltantes para depósito inativo.**
    - `updateWarehouse` permite desativar depósito sem validar reservas/saldos/uso operacional.
    - Ajuste bloqueia depósito inativo (bom), mas falta política para leitura/relatórios/transições.

12. **Validações de domínio ainda mínimas.**
    - Não impede ciclos de categoria pai (não há endpoint de update de parent com proteção específica além de FK; mas pode haver ciclo via updates futuros/modelagem).
    - Não valida moeda suportada além de tamanho 3.
    - `priceCents`/custos não têm teto; apenas >=0.

13. **Modelo de imagens/opções incompleto para fase 1 "catálogo vendável completo".**
    - Existem tabelas (`product_images`, `product_options`, `product_option_values`, `variant_option_values`), mas não há rotas admin para gerenciá-las.
    - Storefront mapeia imagem por `storage_key` para URL local `/images/...` (placeholder), sem upload/CDN/validação.

14. **`stock_reservations` criada sem fluxo.**
    - Tabela existe (fase 3 depende), sem rotas/serviço/expiração. Isso é aceitável se documentado como preparação, mas precisa estar explícito no baseline.

## Questões para decisão

- **P1-Q1:** Exigir `Idempotency-Key` obrigatório em `POST /v1/admin/stock-adjustments` já no saneamento da Fase 1? R: Sim.
- **P1-Q2:** Qual o contrato de replay idempotente (mesmo status 201, ou 200 com header `Idempotent-Replay`)? R: 200 com header.
- **P1-Q3:** Adicionar auditoria para todas mutações admin de catálogo/depósito agora? R: Sim, implemente os registros.
- **P1-Q4:** Adotar `If-Match` (além de `version` no body) para updates concorrentes? R: Sim
- **P1-Q5:** Como tratar `archived` vs `deletedAt` (fonte única de verdade)? R: Mantenha `archived` em vez de `deletedAt`.
- **P1-Q6:** Imagens/opções de variante entram no saneamento da Fase 1 ou ficam para fase posterior? R: Entra na Fase 1.

## Ações corretivas recomendadas (saneamento Fase 1)

1. Tornar idempotência obrigatória e testada para ajuste de estoque; padronizar replay/conflito.
2. Adicionar integração Postgres/Testcontainers para serviços/rotas de catálogo e estoque.
3. Criar matriz de autorização para todas as rotas admin de catálogo/estoque.
4. Adicionar teste de concorrência (última unidade / ajustes paralelos / version conflict).
5. Implementar auditoria para mutações admin (mínimo: actor, action, entity, before/after, trace/ip).
6. Definir política de arquivamento/versionamento (`If-Match`, transições de status, soft delete).
7. Enriquecer respostas de estoque com dados de produto/variante/depósito para operação.
8. Documentar ou remover escopo preparado não usado (`stock_reservations`, options/images sem API).

## Critério de aceite (Fase 1)

- CRUD catálogo/estoque coberto por integração real com Postgres.
- Matriz de autorização completa para rotas admin da fase.
- Ajuste de estoque idempotente, transacional e testado sob concorrência.
- Auditoria registrada para mutações admin da fase.
- Sem ambiguidades de versionamento/arquivamento.

# ADR 0003 - Revisão da Fase 2 (Vitrine e Carrinho)

- Status: Aprovada (saneamento autorizado; Fase 3 bloqueada até cumprir critérios)
- Data: 2026-12-11
- Decisores: time de engenharia
- Escopo: vitrine pública (catálogo), detalhe de produto, carrinho guest/autenticado, merge de carrinho, proxies web e contratos storefront.
- Depende de: `0001-phase-0-foundation-review.md`, `0002-phase-1-catalog-stock-review.md`.

## Contexto

A Fase 2 está parcialmente implementada: API de storefront/carrinho, schema de carrinho, páginas web e proxies Next.js. Esta ADR avalia prontidão e riscos antes de avançar para Fase 3 (venda/checkout).

## Evidências (código)

- DB/migrations: `packages/db/src/schema/cart.ts`, `packages/db/migrations/0005_cart.sql`, `0006_cart_guards.sql`.
- Contratos: `packages/contracts/src/storefront/*`.
- API: `apps/api/src/modules/storefront/catalog-service.ts`, `cart-service.ts`, `routes.ts`.
- Web: `apps/web/src/app/page.tsx`, `apps/web/src/app/products/[slug]/page.tsx`, `apps/web/src/app/cart/page.tsx`, `apps/web/src/app/api/cart/*`, componentes de carrinho.
- Testes: `apps/api/test/storefront-routes.test.ts` (mockado; sem DB real). Web sem testes.

## Conformidades observadas

- Endpoints públicos de vitrine separados sob `/v1/store/*` (catálogo/carrinho) e sem exposição de `cost_cents`.
- Carrinho guest com token opaco em cookie (`varejao_cart`) e hash SHA-256 persistido no banco (não persiste token bruto).
- Carrinho do cliente autenticado filtra por `customer_id` da sessão (boa base anti-IDOR).
- Merge guest->customer implementado em transação e limpa cookie guest.
- Preços exibidos usam centavos; formatação pt-BR na web.
- Itens de carrinho usam `variant_id` (unidade vendável), alinhado ao AGENTS.
- Constraints DB para status de carrinho, quantidade > 0, unicidade por carrinho+variante, unicidade de carrinho ativo por cliente/token hash.

## Gaps e riscos

### Bloqueadores

1. **Sem testes de integração/E2E do fluxo de vitrine/carrinho.**
   - Teste atual de storefront usa mocks de serviços/DB e não valida SQL, cookies reais, CORS, sessão, merge com banco, constraints.
   - Web não tem script de teste; sem Playwright para fluxo "listar -> detalhe -> adicionar -> carrinho -> merge após login".

2. **Contrato de merge/autenticação inconsistente na API.**
   - `/v1/store/cart/merge` retorna 401 manual com shape próprio (sem helper `unauthenticated()`/problema padrão completo em todos os pontos). Isso foge do padrão único de erro.
   - Também exige que o cliente chame merge explicitamente; não há política definida para login automático com cookie guest.

3. **Política de disponibilidade/preço no carrinho não definida para fase de venda.**
   - `addCartItem` valida apenas produto/variante ativos/publicados, **não valida disponibilidade de estoque**. Item esgotado pode ser adicionado (UI mostra indisponível, mas API aceita).
   - Carrinho usa preço atual da variante (ok para carrinho), mas não há mecanismo de aviso de mudança de preço/indisponibilidade.
   - Para Fase 3, checkout deverá recalcular no servidor; falta decisão explícita sobre comportamento do carrinho.

4. **Falta validação de robustez em bordas web (proxies).**
   - Proxies repassam `response.text()` e content-type; em falha de rede/JSON inválido/upstream indisponível podem gerar erro não padronizado no cliente.
   - Não há tratamento para timeout, erro de conexão, body vazio inesperado ou 204/JSON mismatch.
   - `POST /api/cart` retorna 204 quando não há cookie guest (atalho de merge) — comportamento útil, mas precisa contrato explícito.

### Altos

5. **Sessão/carrinho com tipagens forçadas e acoplamento frágil.**
   - `storefront/routes.ts` usa `app.auth as never` / `request as never` para resolver sessão.
   - Sinal de dívida de tipagem que pode esconder regressões.

6. **Carrinho guest sem higienização/expiração operacional.**
   - `expires_at` é setado (30 dias), mas não há job/rotina de expiração/limpeza.
   - Carrinhos `active` expirados podem acumular.

7. **Uso de `process.env.NODE_ENV` direto no domínio de carrinho.**
   - `cart-service.ts` define cookie `secure` por `process.env.NODE_ENV`, não por env validado da API.
   - Regra de configuração deve ser centralizada/consistente.

8. **Merge silencioso pode mascarar conflito de quantidade.**
   - `mergeGuestCartIntoCustomer` limita quantidade ao máximo 99 com `Math.min(99, ...)` sem informar o usuário.
   - Pode haver perda silenciosa de intenção de compra.

9. **Ausência de proteção anti-abuso.**
   - Sem rate limiting para endpoints de carrinho/storefront.
   - Sem limites adicionais por IP/sessão além de tamanho de payload padrão.

### Médios

10. **Catálogo storefront com N+1/consultas pesadas em listagem.**
    - `listStorefrontProducts` faz consulta principal + categorias + imagens por página (aceitável no MVP), mas sem testes de desempenho/índices específicos para busca textual.
    - Busca usa `ilike '%term%'` sem estratégia de índice para escala.

11. **Imagens são placeholder por convenção de path.**
    - `mapImageUrl` converte `storage_key` para `/images/...`; não há pipeline de upload, CDN, validação de propriedade de arquivo ou URLs assinadas.

12. **Acessibilidade/UX de erro parcial no web.**
    - Mensagens de erro genéricas (`Não foi possível atualizar.`), sem detalhe por `code` RFC 9457.
    - Componentes client não distinguem 401/409/422.

13. **Sem contrato de ordenação/paginação estável testado ponta a ponta.**
    - Cursor do storefront inclui `sort` (bom), mas falta teste de integração cobrindo paginação por sort e cursor inválido com DB real.

14. **Falta de política para produtos indisponíveis no carrinho.**
    - API retorna `isAvailable`/ `availableQuantity` no item, mas não há regra para revalidação automática no carregamento/checkout.

## Questões para decisão

- **P2-Q1:** O carrinho deve bloquear adição quando `availableQuantity <= 0`? (recomendado: sim, com erro de negócio claro). R: Sim
- **P2-Q2:** O merge guest->customer deve ocorrer automaticamente no login da web? onde (API auth hook, callback web, endpoint dedicado)? R: Sim, no auth hook.
- **P2-Q3:** Como comunicar truncamento de quantidade no merge (erro 409, aviso estruturado, ou `adjustedItems` no payload)? R: Aviso estruturado.
- **P2-Q4:** O endpoint `POST /api/cart` (proxy de merge) deve retornar 204, 200 com cart, ou 401 problem details quando sem sessão? R: 200 com cart.
- **P2-Q5:** Quais SLAs de expiração/limpeza de carrinho/reserva serão adotados antes da Fase 3? Sem reserva no carrinho(Apenas no checkout por 15 a 30 minutos), expiração do carrinho de 7 a 30 dias para usuarios logados e 24 a 72 horas para visitantes e batch diário ou semanal.
- **P2-Q6:** A Fase 2 exige suporte a imagens reais (upload/storage) ou placeholder é aceito até fase posterior? R: A definir, nesse momento, mantenha placeholder. Possivelmente no futuro utilize serviço blob da vercel.

## Ações corretivas recomendadas (saneamento Fase 2)

1. Adicionar testes de integração (Postgres real) para storefront/catalog/cart/merge.
2. Adicionar testes web (unit/integration) e E2E Playwright para fluxo principal da vitrine/carrinho.
3. Padronizar erros 401/409/422 no merge e nos proxies web; remover shape manual divergente.
4. Definir e implementar política de disponibilidade no carrinho (adicionar/atualizar/merge/exibir).
5. Implementar merge automático pós-login (ou documentar fluxo obrigatório) com teste.
6. Tratar truncamento/ajustes de merge de forma explícita no contrato.
7. Remover casts `as never`; tipar contexto de sessão/auth corretamente.
8. Centralizar config de cookie seguro via env validado.
9. Adicionar rotina de expiração/limpeza de carrinho (job/SQL/cron) com ADR operacional.
10. Definir contrato para imagens (placeholder temporário vs storage real) antes de Fase 3.

## Critério de aceite (Fase 2)

- Fluxo vitrine/carrinho coberto por integração real e E2E.
- Merge de carrinho definido, automático ou explicitamente contratado, e testado.
- Política de disponibilidade/preço/quantidade explícita e consistente com Fase 3.
- Erros padronizados RFC 9457 ponta a ponta (API + proxies web).
- Sem mojibake e sem dívida de tipagem crítica em rotas storefront.

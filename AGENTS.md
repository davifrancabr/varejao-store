<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# AGENTS.md

Guia para agentes de código (e pessoas) que trabalham neste repositório. Leia antes de alterar qualquer coisa.

> Os comandos abaixo seguem a convenção planejada para o projeto. Se um script ainda não existir ou tiver outro nome, confira o `package.json` do pacote e atualize este arquivo no mesmo commit.

## 1. O que é este projeto

Aplicativo de loja com três superfícies e um único backend:

| Superfície            | Pasta                | Stack                                                           | Quem usa          |
| --------------------- | -------------------- | --------------------------------------------------------------- | ----------------- |
| API                   | `apps/api`           | Node.js LTS, TypeScript, Fastify, Zod, Drizzle, **better-auth** | Web e desktop     |
| Loja web              | `apps/web`           | Next.js (App Router), React, TypeScript, Tailwind               | Clientes          |
| Desktop (back-office) | `apps/desktop`       | Tauri 2 (Rust) + Vite + React + TypeScript                      | Funcionários      |
| Banco                 | `packages/db`        | PostgreSQL, Drizzle, migrations versionadas                     | API               |
| Contratos             | `packages/contracts` | Schemas Zod, tipos da API e **definição de papéis/permissões**  | API, web, desktop |

Outros pacotes: `packages/ui` (componentes React compartilhados), `packages/config` (tsconfig/eslint/prettier base), `infra/` (docker-compose, CI, deploy).

## 2. Princípios que não se negociam

1. **Regras de negócio vivem só na API.** Web e desktop exibem dados e enviam intenções. Nunca duplique regra (preço, estoque, permissão, transição de status) no front nem no Rust.
2. **O banco protege a si mesmo.** Toda regra simples vira constraint (`CHECK`, `UNIQUE`, FK). Não confie só na validação da aplicação.
3. **Dinheiro e estoque são auditáveis.** Nunca sobrescreva nem apague movimentação de estoque, histórico de status, reembolso ou log de auditoria.
4. **`contracts` é a fonte dos tipos da API.** Mudou um formato de resposta? Altere `packages/contracts` primeiro e deixe o compilador apontar o que quebra em web e desktop.
5. **Autenticação é do better-auth.** Não escreva login, sessão, hash de senha, verificação de e-mail, 2FA ou gestão de usuários à mão. Configure o better-auth e seus plugins (seção 6).
6. **Simples antes de sofisticado.** Monólito modular, sem microsserviços, sem Elasticsearch, sem offline no desktop. Esses itens estão adiados de propósito.

## 3. Comandos

Use sempre **pnpm** (nunca npm ou yarn). Execute da raiz, salvo indicação.

```
pnpm install                         # instala tudo
pnpm dev                             # sobe API + web (e dependências via docker-compose)
pnpm --filter @loja/api dev          # só a API
pnpm --filter @loja/web dev          # só a loja
pnpm --filter @loja/desktop tauri dev  # desktop

pnpm typecheck                       # TypeScript em todos os pacotes
pnpm lint                            # ESLint + Prettier (check)
pnpm test                            # Vitest (unitário + integração)
pnpm test:e2e                        # Playwright

pnpm auth:generate                   # better-auth CLI: gera o schema Drizzle das tabelas de auth
pnpm db:generate                     # gera migration SQL a partir do schema Drizzle
pnpm db:migrate                      # aplica migrations no banco local
pnpm db:studio                       # inspeção local do banco
pnpm auth:create-admin               # cria o primeiro usuário admin (dev/seed)
```

`auth:generate` encapsula o CLI do better-auth (`auth generate`). Fluxo ao mudar plugins ou campos de auth: `auth:generate` → revisar o diff do schema → `db:generate` → `db:migrate`.

Antes de dar uma tarefa por concluída, rode no mínimo `pnpm typecheck`, `pnpm lint` e os testes dos pacotes que você tocou.

## 4. Convenções de código

- **Idioma:** código, identificadores, commits e comentários em **inglês**. Textos exibidos ao usuário em **pt-BR**, via camada de i18n (nada de string solta em componente).
- **TypeScript estrito.** Proibido `any` sem comentário justificando. Prefira `unknown` + validação com Zod nas bordas.
- **Validação nas bordas:** toda entrada externa (HTTP, webhook, arquivo, variável de ambiente) passa por um schema Zod. As rotas do próprio better-auth já validam as suas.
- **Variáveis de ambiente** são validadas na inicialização. A aplicação não sobe com configuração faltando (inclui `BETTER_AUTH_SECRET` e `BETTER_AUTH_URL`).
- **Imports:** módulos conversam pela API pública do outro módulo (arquivo `index`), nunca por caminho interno.
- **Formatação:** Prettier decide. Não discuta estilo em review.
- **Commits:** Conventional Commits (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`), um assunto por commit.

## 5. Banco de dados (`packages/db`)

O esquema de negócio e os diagramas ER estão em `docs/arquitetura_loja.pdf`. O schema Drizzle é a **fonte**; tipos de domínio derivam dele.

**Convenções:**

- Tabelas e colunas em `snake_case`; tabelas no **plural**.
- **PK:** UUID v7 na coluna `id`. Nas tabelas do better-auth, configure `advanced.database.generateId` com um gerador de UUID v7 para manter o padrão. Tabelas de junção usam PK composta.
- **Dinheiro:** `bigint` em **centavos** + `currency` (padrão `BRL`). Nunca `float`, nunca `numeric` solto.
- **Datas:** sempre `timestamptz`, em UTC. Conversão de fuso só na exibição.
- `created_at` e `updated_at` nas tabelas mutáveis de negócio; `updated_at` é mantido por **trigger**.
- **Soft delete** (`deleted_at`) só em catálogo. **Nunca** em movimentações financeiras e de estoque. Usuários não têm soft delete: veja anonimização na seção 10.
- **FK** sempre declarada, `ON DELETE RESTRICT` por padrão. `CASCADE` só em dependência pura (itens do carrinho, junções). Toda FK tem índice.
- **E-mail:** `citext` com unique (a coluna `email` de `users` segue essa regra).
- Enums nativos do Postgres só para conjuntos estáveis; conjuntos que mudam viram tabela.

**Migrations:**

- Só para frente. **Nunca edite uma migration já aplicada**; crie outra.
- Uma migration por mudança lógica, com nome descritivo.
- Mudança destrutiva (drop de coluna/tabela) exige duas etapas: parar de usar, depois remover.

**Tabelas do better-auth (identidade):**

| Tabela          | Origem             | Observação                                                                                        |
| --------------- | ------------------ | ------------------------------------------------------------------------------------------------- |
| `users`         | core               | Cliente **e** funcionário. Colunas do plugin admin: `role`, `banned`, `ban_reason`, `ban_expires` |
| `sessions`      | core               | Token de sessão, expiração, IP, user agent. Plugin admin adiciona `impersonated_by`               |
| `accounts`      | core               | Um método de login por linha (`credential` para e-mail/senha, ou provedor social)                 |
| `verifications` | core               | Tokens de verificação de e-mail e redefinição de senha                                            |
| `two_factors`   | plugin `twoFactor` | Segredo TOTP e códigos de backup (fase 2)                                                         |

Regras para essas tabelas:

- **Não edite à mão.** Elas nascem do `pnpm auth:generate` a partir da configuração do better-auth. Para nomes em `snake_case` e plural use as opções do próprio better-auth (`modelName`, `fields`, `usePlural` do adapter Drizzle) ou o `casing` do Drizzle, e **revise o diff gerado** antes de commitar.
- **Não adicione colunas de negócio em `users`.** Dados específicos de cliente ficam em tabelas próprias ligadas por FK (ex.: `customer_profiles` com telefone e CPF/CNPJ; `customer_addresses`). Campo extra em `users` só via `additionalFields` e quando for realmente dado de autenticação.
- **FKs de negócio apontam para `users.id`:** `orders.customer_id`, `carts.customer_id`, `customer_addresses.customer_id`, `coupon_redemptions.customer_id` e as colunas de autoria de funcionário (`stock_movements.staff_user_id`, `purchase_orders.created_by`, `order_status_history.changed_by_staff_id`, `refunds.staff_user_id`). Que a pessoa é de fato funcionário é regra de **serviço**, não de FK.

**Invariantes de negócio que você não deve quebrar:**

- `product_variants` é a unidade vendável e estocável. Carrinho, estoque, compras e pedidos apontam para `variant_id`, nunca para `product_id`.
- `stock_levels` = saldo materializado. `stock_movements` = ledger imutável. **Os dois são atualizados na mesma transação.** Saldo sem movimentação correspondente é bug.
- `stock_levels`: `on_hand >= 0`, `reserved >= 0`, `reserved <= on_hand`. Disponível = `on_hand − reserved`.
- `order_items` e os endereços do pedido são **snapshots** (SKU, nomes, preço unitário, endereço). Não os recalcule a partir do catálogo.
- `audit_logs`, `stock_movements`, `order_status_history` e `refunds` são só de inserção.
- Referências polimórficas (`audit_logs`, `stock_movements.reference_*`) não têm FK por decisão consciente. Valide no serviço.

## 6. Autenticação e autorização (better-auth + plugin admin)

### 6.1 Modelo

- **Uma só tabela de usuários** (`users`), com o campo `role` do plugin admin. Cliente e funcionário são a mesma entidade de autenticação, diferenciados por papel.
- **Papéis** (strings em `users.role`):

| Papel         | Quem               | Observação                                                        |
| ------------- | ------------------ | ----------------------------------------------------------------- |
| `customer`    | Cliente da loja    | `defaultRole` do plugin. Atribuído no cadastro público            |
| `admin`       | Administrador      | Gerencia usuários, papéis, banimento. Único papel em `adminRoles` |
| `manager`     | Gerente            | Produtos, estoque, pedidos, relatórios, reembolso                 |
| `stock_clerk` | Estoquista         | Estoque e leitura de produtos                                     |
| `sales`       | Atendimento/vendas | Pedidos e clientes (leitura)                                      |

- **Staff** = qualquer papel diferente de `customer`.
- **Permissões ficam em código, não em tabelas.** O plugin admin usa `createAccessControl` com _statements_ (recurso → ações) e `ac.newRole(...)` por papel. Substitui as antigas tabelas `roles`/`permissions`/`role_permissions`. Consequência aceita: criar um papel novo exige deploy.
- A definição (`ac`, `statements`, `roles`) vive em **`packages/contracts/auth/access.ts`**, importada por API, web e desktop. A API a usa para **impor**; o front a usa só para esconder/mostrar UI.

Exemplo de vocabulário de permissões (estenda os _statements_ padrão do plugin):

| Recurso            | Ações                                                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `user` / `session` | padrão do plugin admin (`create`, `list`, `set-role`, `ban`, `impersonate`, `delete`, `set-password`, `get`, `update`, `revoke`...) |
| `product`          | `create`, `read`, `update`, `archive`                                                                                               |
| `stock`            | `read`, `adjust`, `transfer`, `count`                                                                                               |
| `order`            | `read`, `update-status`, `cancel`, `ship`                                                                                           |
| `refund`           | `create`                                                                                                                            |
| `customer`         | `read`                                                                                                                              |
| `report`           | `read`                                                                                                                              |

### 6.2 Configuração (regras)

- Instância única do better-auth em `apps/api/src/modules/identity/auth.ts`, usando o **adapter Drizzle** e o mesmo banco.
- Plugins: **`admin`** (com `ac`, `roles`, `defaultRole: "customer"`, `adminRoles: ["admin"]`), **`twoFactor`** (fase 2, obrigatório para staff), **`bearer`** (desktop, veja 6.4).
- O campo `role` é **server-owned**: nunca aceite `role` vindo de input público. O cadastro pública sempre cria `customer`.
- **Senha:** use o padrão do better-auth. Não substitua o algoritmo de hash sem decisão registrada.
- **Rate limiting:** use o do better-auth, com `secondaryStorage` em Redis em produção. Limites mais duros em login e redefinição de senha.
- **E-mails** (verificação, redefinição de senha) saem pelos callbacks do better-auth, enfileirando no job de e-mail. Não envie e-mail de dentro do hook síncrono.
- **`trustedOrigins`** lista explicitamente: a origem da loja web e a origem do webview do Tauri. Nada de curinga.
- Montagem no Fastify: o handler do better-auth fica em `/v1/auth/*` (via `basePath`). O resto da API não reimplementa essas rotas.

### 6.3 Como a API usa a sessão

- Toda rota protegida resolve a sessão com `auth.api.getSession({ headers })`. Sem sessão válida: 401.
- **`/v1/store/*`**: exige sessão. Filtra tudo por `session.user.id` **dentro do repositório** (proteção contra IDOR). Funcionário logado não ganha acesso a dado de outro cliente por isso.
- **`/v1/admin/*`**: exige sessão **e** papel de staff **e** a permissão da rota, verificada com `auth.api.userHasPermission` (ou a checagem equivalente do plugin). Verifique a **permissão** (`stock: ["adjust"]`), nunca o nome do papel.
- Conta `banned` não autentica (comportamento do plugin). Desligar um funcionário = **banir**, não apagar, e revogar suas sessões.
- Toda ação administrativa sensível grava em `audit_logs`: mudança de papel, banimento, impersonação, redefinição de senha de terceiros, criação de funcionário. Use os hooks do better-auth (`databaseHooks` / hooks de endpoint) para não depender de lembrar de chamar.

### 6.4 Clientes

- **Web (Next.js):** sessão por **cookie** gerenciado pelo better-auth, `HttpOnly`/`Secure`/`SameSite`. Mantenha web e API sob o mesmo site (rewrites/BFF do Next) para evitar problemas de CORS e de cookie. Use `createAuthClient`.
- **Desktop (Tauri):** o webview não compartilha cookies de forma confiável com a API, então use o plugin **`bearer`**: o token de sessão é devolvido em header e enviado como `Authorization: Bearer`. **O token é guardado no cofre do SO via comando Rust** (Keychain, Credential Manager, Secret Service). **Nunca** em `localStorage`. Use `createAuthClient` com `adminClient({ ac, roles })` para a UI do back-office.
- Login do desktop é **só e-mail e senha** (+ 2FA). Sem cadastro público nesse app.

### 6.5 Provisionamento de pessoas

- **Cliente:** cadastro público (`signUp.email`) → papel `customer`.
- **Funcionário:** criado **apenas** por um `admin`, via `admin.createUser` com o papel desejado. Não existe cadastro público de staff.
- **Primeiro admin:** `pnpm auth:create-admin` (dev) ou seed controlado em produção. Nunca com senha fixa no repositório.
- **Mudança de papel:** só `admin`, via `admin.setRole`, auditada.
- **Impersonação:** só `admin`, para suporte, auditada, e **não** habilitar impersonar outros admins.

### 6.6 O que não fazer

- Criar tabelas `customers`, `staff_users`, `roles`, `permissions` ou `refresh_tokens` próprias. Elas foram substituídas pelo better-auth.
- Guardar permissão em tabela própria ou comparar `role === "admin"` espalhado pelo código.
- Confiar em papel ou permissão vindos do cliente (corpo, query, header customizado).
- Ler a tabela `sessions` ou `accounts` diretamente na regra de negócio; use a API do better-auth.
- Logar token de sessão, senha ou segredo TOTP.

## 7. API (`apps/api`)

**Estrutura:** monólito modular em `modules/<dominio>/` com `routes` → `service` → `repository` (+ `events`). Rotas chamam serviços; serviços chamam repositórios; módulos só se falam pelo serviço público uns dos outros. Módulos: `identity` (integração com o better-auth), `catalog`, `inventory`, `cart`, `orders`, `payments`, `shipping`, `reports`.

**Convenções HTTP:**

- REST + JSON, prefixo `/v1`. Três áreas: `/v1/auth/*` (better-auth), `/v1/store/*` (cliente) e `/v1/admin/*` (staff).
- Recursos no plural; ações fora do CRUD como sub-recurso (`POST /v1/admin/orders/{id}/cancel`).
- JSON em `camelCase` (mapeamento na borda; o banco segue `snake_case`).
- Dinheiro no JSON: inteiro em centavos + código da moeda. Formatação é da tela.
- Paginação por **cursor** em listas grandes e mutáveis; filtros e ordenação por **allowlist** (nunca ordenar por coluna arbitrária).
- **Erro:** formato único inspirado no RFC 9457 (`type`, `title`, `status`, `detail`, `code` estável, `errors[]`, `traceId`). As respostas de erro do better-auth são traduzidas para esse formato na borda da API quando passam pelo nosso código.
- **Idempotência:** `POST /checkout`, ajuste de estoque e reembolso exigem `Idempotency-Key`.
- **Concorrência otimista:** recursos editáveis no back-office usam `version` + `If-Match`.

**Segurança geral:**

- Nunca toque em dados de cartão. Use a tokenização/checkout do provedor.
- `cost_cents` nunca aparece em resposta de `/store`.
- Webhooks: verifique assinatura e deduplique por `payment_events (provider, provider_event_id)`.

**Fluxos críticos (não altere sem entender):**

- **Checkout:** recalcula preços no servidor; em **uma transação** cria pedido `pending_payment`, itens com snapshot e reservas com expiração. Pagamento aprovado converte reservas em movimentações de venda e baixa `on_hand`. Job expira pedidos não pagos e libera reservas. Compra como visitante é permitida (`orders.customer_id` nulo).
- **Ajuste de estoque:** grava movimentação + atualiza saldo na mesma transação, com bloqueio de linha (`FOR UPDATE`) ou `UPDATE` condicional atômico, e registra em `audit_logs`.
- **Status de pedido:** máquina de estados no serviço. Toda transição grava linha em `order_status_history`.

## 8. Loja web (`apps/web`)

- Next.js App Router. **ISR** para home, categorias e produto; SSR para busca; carrinho, checkout e conta são dinâmicos e não indexáveis.
- Autenticação via `createAuthClient` do better-auth; sessão por cookie. Páginas de conta e checkout verificam sessão no servidor.
- Estado de servidor com **TanStack Query**; estado local com React. Só adicione Zustand se surgir estado global real.
- Formulários com **React Hook Form + Zod**, reutilizando schemas de `contracts`.
- UI com Tailwind + componentes acessíveis (Radix/shadcn). **Acessibilidade é requisito**: teclado, contraste, leitor de tela.
- Páginas de produto levam metadados e dados estruturados `schema.org/Product`.
- Imagens via CDN em AVIF/WebP, com `next/image`.

## 9. Desktop (`apps/desktop`)

- **Vite + React**, não Next.js. O Tauri serve arquivos estáticos locais; SSR/ISR não se aplicam a uma ferramenta interna.
- Tabelas grandes com **TanStack Table** (ordenação, filtro, virtualização).
- O desktop é **cliente da mesma API**. **Não** coloque regra de negócio no Rust.
- Autenticação conforme 6.4: plugin `bearer`, token no cofre do SO. A UI esconde o que o papel não permite usando `ac`/`roles` de `contracts`, mas **quem decide é a API**.
- O Rust (`src-tauri`) cuida só do que o navegador não faz bem: cofre do SO para o token, impressão de etiquetas, leitor serial/HID, diálogos nativos de arquivo, auto-update assinado, notificações.
- **Segurança do Tauri:** capabilities com o mínimo necessário; todo comando Rust valida seus argumentos; CSP restritiva permitindo apenas o domínio da API.
- Fase 1 é **online-only**. Não implemente fila offline antes da fase 2 (e então só para estoque, com `Idempotency-Key`).

## 10. Testes e dados pessoais

**Testes:**

- **Unitários** (Vitest) para regras puras: totais, máquina de estados.
- **Integração da API com Postgres real** (Testcontainers), com o better-auth de verdade. **Não mocke o banco nem a autenticação**: constraints, transações, bloqueios e permissões são o que se quer testar.
- **Matriz de autorização:** para cada rota de `/v1/admin/*`, teste pelo menos: sem sessão (401), `customer` (403), staff sem a permissão (403), staff com a permissão (sucesso). Rota nova sem esses casos não está pronta.
- **Teste de concorrência de estoque:** N compras simultâneas da última unidade, e só uma vence. Obrigatório ao mexer em reservas, saldo ou checkout.
- **E2E** (Playwright) para o fluxo de compra na web e os fluxos principais do desktop.
- Bug corrigido ganha teste que reproduz o bug.

**Dados pessoais (LGPD):**

- Colete o mínimo. Não registre dados pessoais em logs.
- **Exclusão de conta de cliente = anonimização**, não delete: sobrescrever nome e e-mail por valores anônimos únicos, apagar `accounts` e `sessions`, banir a conta e remover `customer_profiles` e `customer_addresses`. Pedidos permanecem para fins fiscais, com seus snapshots.

## 11. Como trabalhar neste repositório

**Antes de codar:** leia o módulo inteiro que vai mudar, confira `packages/contracts` e o schema em `packages/db`. Se a tarefa contradiz uma regra deste arquivo, **pare e pergunte**; não contorne.

**Ao codar:**

- Mudanças pequenas e focadas. Não refatore código alheio à tarefa.
- Se mudar o schema: migration + atualização do schema Drizzle + testes + (se for decisão nova) a documentação em `docs/`.
- Se mudar plugins ou campos do better-auth: `pnpm auth:generate`, revise o diff, depois a migration.
- Se mudar a API: atualize `contracts` e o OpenAPI antes de tocar web e desktop.
- Se criar ou mudar permissões: edite `packages/contracts/auth/access.ts` e atualize a matriz de testes.
- Não adicione dependência nova sem justificar (tamanho, manutenção, alternativa já presente). Fixe versões; confirme a versão estável atual antes de instalar.

**Nunca faça:**

- Commitar segredos, `.env` ou chaves (inclui `BETTER_AUTH_SECRET`). Use `.env.example` sem valores reais.
- Editar migration já aplicada.
- Apagar ou alterar linhas de ledger, auditoria, histórico de status ou reembolso.
- Confiar em preço, total, papel ou permissão vindos do cliente.
- Expor `cost_cents`, hash de senha, segredo TOTP, token de sessão ou dados de outro cliente em resposta pública.
- Usar `--no-verify`, desabilitar teste ou regra de lint para "passar".

## 12. Pontos a confirmar na versão instalada

O better-auth evolve rápido e parte da documentação consultada era da linha beta. Antes de implementar, confira na documentação da versão **que você instalou** e registre aqui o resultado:

- Nome do pacote e import do **adapter Drizzle** (há versões com pacote separado).
- Nome do comando do CLI (`auth` vs `@better-auth/cli`) e se `create-admin` existe.
- Opções do plugin admin (`adminRoles`, `defaultRole`, `adminUserIds`, impersonação de admins).
- Uso do plugin **`bearer`** com o Tauri e o fluxo de armazenamento do token.
- Como gerar **UUID v7** em `advanced.database.generateId` e como o CLI emite o tipo da coluna `id`.
- Como obter nomes `snake_case`/plural no schema gerado (`modelName`/`fields`/`usePlural` vs `casing` do Drizzle).

## 13. Definição de pronto

Uma tarefa só está pronta quando:

- [ ] `pnpm typecheck` e `pnpm lint` passam
- [ ] Testes relevantes passam, incluindo o de concorrência quando houver estoque
- [ ] Rotas novas de `/v1/admin/*` têm a matriz de autorização testada
- [ ] Migration criada (se houve mudança de schema) e aplicada localmente sem erro
- [ ] `contracts` e OpenAPI atualizados (se houve mudança de API ou de permissões)
- [ ] Nenhuma regra das seções 2, 5 ou 6 foi violada
- [ ] Mensagem de commit segue Conventional Commits
- [ ] Este arquivo foi atualizado, se uma convenção mudou

## 14. Referências

- `docs/arquitetura_loja.pdf`: arquitetura, diagramas ER, dicionário de relacionamentos, enums e regras de integridade.
- Documentação do better-auth: conceitos de banco de dados e o plugin admin, na versão instalada.
- Fases do roadmap: 0 Fundação → 1 Catálogo e estoque → 2 Vitrine → 3 Venda → 4 Operação → 5 Maturidade. Trabalhe na fase corrente; não antecipe itens das seguintes.

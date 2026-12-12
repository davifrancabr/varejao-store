import type { Brand, Product, ProductStatus } from '@varejao-store/contracts/catalog';
import { Archive, ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { PermissionDenied } from '@/components/ui/permission-denied';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { archiveProduct, createProduct, listBrands, listProducts } from '@/lib/admin-api';
import { getErrorMessage } from '@/lib/error-messages';
import { formatDateTime, slugify, truncateMiddle } from '@/lib/format';
import { productStatusLabel, productStatusTone } from '@/lib/labels';
import { hasPermission } from '@/lib/permissions';
import { useSession } from '@/session/session-context';

const productStatuses: ProductStatus[] = ['draft', 'active', 'archived'];

type ProductPageState = {
  items: Product[];
  nextCursor: string | null;
};

export function ProductsPage() {
  const { user, token } = useSession();
  const role = user?.role ?? null;
  const canRead = hasPermission(role, { product: ['read'] });
  const canCreate = hasPermission(role, { product: ['create'] });
  const canArchive = hasPermission(role, { product: ['archive'] });

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | ProductStatus>('');
  const [brandId, setBrandId] = useState('');
  const [brands, setBrands] = useState<Brand[]>([]);
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [page, setPage] = useState<ProductPageState>({ items: [], nextCursor: null });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const cursor = cursors[cursors.length - 1] ?? null;

  useEffect(() => {
    if (!canRead || !token) {
      return;
    }

    const controller = new AbortController();

    listBrands(token, controller.signal)
      .then(result => setBrands(result.items))
      .catch(() => {
        // Brand filtering is optional; the product list remains usable without it.
      });

    return () => controller.abort();
  }, [canRead, token]);

  useEffect(() => {
    if (!canRead || !token) {
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    listProducts(
      {
        search: search || undefined,
        status: status || undefined,
        brandId: brandId || undefined,
        cursor: cursor ?? undefined,
        limit: 20
      },
      token,
      controller.signal
    )
      .then(result => setPage(result))
      .catch(fetchError => {
        if (controller.signal.aborted) {
          return;
        }

        setError(getErrorMessage(fetchError));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [brandId, canRead, cursor, reloadKey, search, status, token]);

  if (!canRead) {
    return <PermissionDenied message="Seu perfil não tem a permissão product:read." />;
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setCursors([null]);
  }

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setStatus('');
    setBrandId('');
    setCursors([null]);
  }

  function refreshFirstPage() {
    setCursors([null]);
    setReloadKey(current => current + 1);
  }

  async function handleArchive(product: Product) {
    if (!token) {
      return;
    }

    const confirmed = window.confirm(`Arquivar o produto "${product.name}"?`);

    if (!confirmed) {
      return;
    }

    setActionError(null);
    setBusyProductId(product.id);

    try {
      await archiveProduct(product.id, token);
      refreshFirstPage();
    } catch (archiveError) {
      setActionError(getErrorMessage(archiveError));
    } finally {
      setBusyProductId(null);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Catálogo"
        title="Produtos"
        description="Consulte e gerencie os produtos vendáveis. Variações e estoque ficam nas respectivas áreas."
        actions={
          canCreate ? (
            <Button type="button" onClick={() => setShowCreate(current => !current)}>
              <Plus aria-hidden="true" />
              {showCreate ? 'Fechar formulário' : 'Novo produto'}
            </Button>
          ) : null
        }
      />

      {showCreate && canCreate && token ? (
        <CreateProductCard
          token={token}
          brands={brands}
          onCreated={() => {
            setShowCreate(false);
            refreshFirstPage();
          }}
        />
      ) : null}

      <Card>
        <form className="filters" onSubmit={handleSearch}>
          <Field label="Buscar" htmlFor="product-search" className="filter-grow">
            <div className="input-with-icon">
              <Search aria-hidden="true" />
              <Input
                id="product-search"
                type="search"
                placeholder="Nome ou slug do produto"
                value={searchInput}
                onChange={event => setSearchInput(event.target.value)}
              />
            </div>
          </Field>

          <Field label="Status" htmlFor="product-status">
            <Select
              id="product-status"
              value={status}
              onChange={event => {
                setStatus(event.target.value as '' | ProductStatus);
                setCursors([null]);
              }}
            >
              <option value="">Todos</option>
              {productStatuses.map(item => (
                <option key={item} value={item}>
                  {productStatusLabel(item)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Marca" htmlFor="product-brand">
            <Select
              id="product-brand"
              value={brandId}
              onChange={event => {
                setBrandId(event.target.value);
                setCursors([null]);
              }}
            >
              <option value="">Todas</option>
              {brands.map(brand => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </Select>
          </Field>

          <div className="filter-actions">
            <Button type="submit">Filtrar</Button>
            <Button type="button" variant="ghost" onClick={resetFilters}>
              Limpar
            </Button>
          </div>
        </form>
      </Card>

      {error ? <ErrorAlert message={error} /> : null}
      {actionError ? (
        <ErrorAlert message={actionError} onDismiss={() => setActionError(null)} />
      ) : null}

      <Card className="table-card">
        {isLoading ? <Spinner label="Carregando produtos" /> : null}

        {!isLoading && page.items.length === 0 ? (
          <EmptyState
            title="Nenhum produto encontrado"
            description={
              search || status || brandId
                ? 'Ajuste os filtros para ampliar a busca.'
                : 'Cadastre o primeiro produto para começar o catálogo.'
            }
          />
        ) : null}

        {page.items.length > 0 ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Status</th>
                  <th>Versão</th>
                  <th>Atualizado em</th>
                  {canArchive ? <th className="table-actions-header">Ações</th> : null}
                </tr>
              </thead>
              <tbody>
                {page.items.map(product => (
                  <tr key={product.id}>
                    <td>
                      <p className="cell-title">{product.name}</p>
                      <p className="cell-subtitle">/{product.slug}</p>
                      <p className="cell-mono" title={product.id}>
                        {truncateMiddle(product.id, 20)}
                      </p>
                    </td>
                    <td>
                      <Badge tone={productStatusTone(product.status)}>
                        {productStatusLabel(product.status)}
                      </Badge>
                    </td>
                    <td className="numeric">{product.version}</td>
                    <td>{formatDateTime(product.updatedAt)}</td>
                    {canArchive ? (
                      <td className="table-actions">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          isLoading={busyProductId === product.id}
                          disabled={product.deletedAt !== null}
                          onClick={() => void handleArchive(product)}
                        >
                          <Archive aria-hidden="true" />
                          Arquivar
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <footer className="pagination">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={cursors.length <= 1 || isLoading}
            onClick={() => setCursors(current => current.slice(0, -1))}
          >
            <ChevronLeft aria-hidden="true" />
            Anterior
          </Button>
          <span className="pagination-info">{page.items.length} produto(s) nesta página</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!page.nextCursor || isLoading}
            onClick={() => {
              if (page.nextCursor) {
                setCursors(current => [...current, page.nextCursor]);
              }
            }}
          >
            Próxima
            <ChevronRight aria-hidden="true" />
          </Button>
        </footer>
      </Card>
    </div>
  );
}

function CreateProductCard({
  token,
  brands,
  onCreated
}: Readonly<{
  token: string;
  brands: Brand[];
  onCreated: () => void;
}>) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProductStatus>('draft');
  const [brandId, setBrandId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const finalSlug = (slug.trim() || slugify(trimmedName)).trim();

    if (trimmedName.length === 0) {
      setError('Informe o nome do produto.');
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) {
      setError('O slug deve ser kebab-case (letras minúsculas, números e hífens).');
      return;
    }

    setIsSubmitting(true);

    try {
      await createProduct(
        {
          name: trimmedName,
          slug: finalSlug,
          description: description.trim() || undefined,
          status,
          brandId: brandId || undefined
        },
        token
      );
      onCreated();
    } catch (createError) {
      setError(getErrorMessage(createError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="form-grid">
        <div className="form-grid-header">
          <div>
            <h2 className="card-title">Novo produto</h2>
            <p className="card-description">
              O produto começa sem variações; cadastre-as para torná-lo vendável.
            </p>
          </div>
        </div>

        {error ? <ErrorAlert message={error} /> : null}

        <Field label="Nome" htmlFor="new-product-name">
          <Input
            id="new-product-name"
            value={name}
            onChange={event => setName(event.target.value)}
            placeholder="Café especial 500 g"
            required
          />
        </Field>

        <Field
          label="Slug"
          htmlFor="new-product-slug"
          hint="Deixe em branco para gerar a partir do nome."
        >
          <Input
            id="new-product-slug"
            value={slug}
            onChange={event => setSlug(event.target.value)}
            placeholder="cafe-especial-500g"
          />
        </Field>

        <Field label="Marca" htmlFor="new-product-brand">
          <Select
            id="new-product-brand"
            value={brandId}
            onChange={event => setBrandId(event.target.value)}
          >
            <option value="">Sem marca</option>
            {brands.map(brand => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Status" htmlFor="new-product-status">
          <Select
            id="new-product-status"
            value={status}
            onChange={event => setStatus(event.target.value as ProductStatus)}
          >
            {productStatuses.map(item => (
              <option key={item} value={item}>
                {productStatusLabel(item)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Descrição" htmlFor="new-product-description" className="form-span">
          <Textarea
            id="new-product-description"
            rows={3}
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="Detalhes que aparecerão na vitrine."
          />
        </Field>

        <div className="form-actions form-span">
          <Button type="submit" isLoading={isSubmitting}>
            Criar produto
          </Button>
        </div>
      </form>
    </Card>
  );
}

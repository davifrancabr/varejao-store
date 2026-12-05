import Link from 'next/link';

import { formatMoney } from '@/lib/format';
import { listCategories, listProducts } from '@/lib/storefront-api';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function HomePage({ searchParams }: Props) {
  const sp = await searchParams;
  const query = {
    search: first(sp.search),
    category: first(sp.category),
    sort: first(sp.sort)
  };

  const [productsResult, categoriesResult] = await Promise.all([
    listProducts(query).catch(() => ({ items: [], nextCursor: null })),
    listCategories().catch(() => ({ items: [] }))
  ]);

  return (
    <>
      <section className="hero">
        <h1>Produtos para o dia a dia</h1>
        <p>Escolha seus itens, confira disponibilidade e monte seu carrinho com calma.</p>
      </section>

      <form className="filters" action="/" method="get">
        <label>
          Busca
          <input name="search" defaultValue={query.search ?? ''} placeholder="Nome ou descrição" />
        </label>
        <label>
          Categoria
          <select name="category" defaultValue={query.category ?? ''}>
            <option value="">Todas</option>
            {categoriesResult.items.map(category => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ordem
          <select name="sort" defaultValue={query.sort ?? 'newest'}>
            <option value="newest">Mais recentes</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
            <option value="name_asc">Nome</option>
          </select>
        </label>
        <button className="button" type="submit">
          Filtrar
        </button>
      </form>

      <h2 className="section-title">Vitrine</h2>
      {productsResult.items.length === 0 ? (
        <div className="empty">
          Nenhum produto encontrado. Se a API estiver rodando e o catálogo tiver produtos ativos,
          eles aparecem aqui.
        </div>
      ) : (
        <div className="grid">
          {productsResult.items.map(product => (
            <Link className="card" href={`/products/${product.slug}`} key={product.id}>
              <div className="card-media">
                {product.primaryImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.primaryImage.url}
                    alt={product.primaryImage.altText ?? product.name}
                  />
                ) : (
                  <span>Sem imagem</span>
                )}
              </div>
              <div className="card-body">
                <p className="card-meta">{product.brand?.name ?? 'Varejão'}</p>
                <h3 className="card-title">{product.name}</h3>
                <div className="price-row">
                  <span className="price">
                    {product.minPriceCents !== null
                      ? formatMoney(product.minPriceCents, product.currency)
                      : 'Consulte'}
                  </span>
                  {product.compareAtPriceCents ? (
                    <span className="compare">
                      {formatMoney(product.compareAtPriceCents, product.currency)}
                    </span>
                  ) : null}
                </div>
                <span className={`pill ${product.available ? 'ok' : 'out'}`}>
                  {product.available ? 'Disponível' : 'Indisponível'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

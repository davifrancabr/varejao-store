import { Search, SlidersHorizontal } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/lib/format';
import { listCategories, listProducts } from '@/lib/storefront-api';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function HomePage({ searchParams }: Readonly<Props>) {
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
    <div className="space-y-8">
      <section className="rounded-2xl border bg-card px-6 py-10 shadow-sm sm:px-10">
        <p className="mb-3 text-sm font-medium tracking-wide text-primary">Vitrine</p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Produtos para o dia a dia
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          Escolha seus itens, confira disponibilidade e monte seu carrinho com calma.
        </p>
      </section>

      <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground">
          <SlidersHorizontal className="size-4 text-muted-foreground" />
          Filtrar produtos
        </div>
        <form className="grid gap-4 md:grid-cols-[1fr_220px_220px_auto]" action="/" method="get">
          <div className="space-y-2">
            <Label htmlFor="search">Busca</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="search"
                name="search"
                defaultValue={query.search ?? ''}
                placeholder="Nome ou descrição"
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Categoria</Label>
            <select
              id="category"
              name="category"
              defaultValue={query.category ?? ''}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas</option>
              {categoriesResult.items.map(category => (
                <option key={category.id} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sort">Ordem</Label>
            <select
              id="sort"
              name="sort"
              defaultValue={query.sort ?? 'newest'}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="newest">Mais recentes</option>
              <option value="price_asc">Menor preço</option>
              <option value="price_desc">Maior preço</option>
              <option value="name_asc">Nome</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full md:w-auto">
              Filtrar
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">Produtos</h2>
          <p className="text-sm text-muted-foreground">
            {productsResult.items.length} resultado(s)
          </p>
        </div>

        {productsResult.items.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center text-muted-foreground">
            <p className="font-medium text-foreground">Nenhum produto encontrado.</p>
            <p className="mt-2 text-sm">
              Se a API estiver rodando e o catálogo tiver produtos ativos, eles aparecem aqui.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {productsResult.items.map(product => (
              <Link key={product.id} href={`/products/${product.slug}` as Route} className="group">
                <Card className="h-full overflow-hidden transition-shadow group-hover:shadow-md">
                  <div className="aspect-4/3 overflow-hidden bg-muted">
                    {product.primaryImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.primaryImage.url}
                        alt={product.primaryImage.altText ?? product.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                        Sem imagem
                      </div>
                    )}
                  </div>
                  <CardHeader className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {product.brand?.name ?? 'Varejão'}
                    </p>
                    <CardTitle className="font-serif text-xl leading-tight">
                      {product.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-semibold text-foreground">
                        {product.minPriceCents !== null
                          ? formatMoney(product.minPriceCents, product.currency)
                          : 'Consulte'}
                      </span>
                      {product.compareAtPriceCents ? (
                        <span className="text-sm text-muted-foreground line-through">
                          {formatMoney(product.compareAtPriceCents, product.currency)}
                        </span>
                      ) : null}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Badge variant={product.available ? 'success' : 'secondary'}>
                      {product.available ? 'Disponível' : 'Indisponível'}
                    </Badge>
                  </CardFooter>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

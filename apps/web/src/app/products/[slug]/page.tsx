import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AddToCartForm } from '@/components/add-to-cart-form';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/lib/format';
import { getProduct } from '@/lib/storefront-api';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { product } = await getProduct(slug);
    const title = product.seoTitle ?? product.name;
    const description = product.seoDescription ?? product.description ?? undefined;
    return { title, description, openGraph: { title, description, type: 'website' } };
  } catch {
    return { title: 'Produto' };
  }
}

export default async function ProductPage({ params }: Readonly<Props>) {
  const { slug } = await params;
  let product;
  try {
    ({ product } = await getProduct(slug));
  } catch {
    notFound();
  }

  const mainImage = product.images[0];
  const defaultVariant =
    product.variants.find(variant => variant.availableQuantity > 0) ?? product.variants[0];

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        Voltar para produtos
      </Link>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="overflow-hidden rounded-2xl border bg-muted">
          <div className="aspect-square">
            {mainImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mainImage.url}
                alt={mainImage.altText ?? product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                Sem imagem
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-medium text-muted-foreground">
              {product.brand?.name ?? 'Varejão'}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{product.name}</h1>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-semibold">
                {defaultVariant
                  ? formatMoney(defaultVariant.priceCents, defaultVariant.currency)
                  : 'Indisponível'}
              </span>
              {defaultVariant?.compareAtPriceCents ? (
                <span className="text-base text-muted-foreground line-through">
                  {formatMoney(defaultVariant.compareAtPriceCents, defaultVariant.currency)}
                </span>
              ) : null}
              <Badge variant={product.available ? 'success' : 'secondary'}>
                {product.available ? 'Disponível' : 'Indisponível no momento'}
              </Badge>
            </div>
          </div>

          {product.description ? (
            <p className="max-w-prose leading-7 text-muted-foreground">{product.description}</p>
          ) : null}

          {defaultVariant ? (
            <div className="rounded-xl border bg-card p-5 shadow-sm">
              <AddToCartForm
                variants={product.variants.map(variant => ({
                  id: variant.id,
                  name: variant.name,
                  availableQuantity: variant.availableQuantity,
                  priceCents: variant.priceCents,
                  currency: variant.currency
                }))}
                defaultVariantId={defaultVariant.id}
              />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
              Produto sem variação disponível para compra.
            </div>
          )}

          {product.categories.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {product.categories.map(category => (
                <span
                  key={category.id}
                  className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground"
                >
                  {category.name}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

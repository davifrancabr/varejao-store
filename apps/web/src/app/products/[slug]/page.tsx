import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AddToCartForm } from '@/components/add-to-cart-form';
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

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  let product;
  try {
    ({ product } = await getProduct(slug));
  } catch {
    notFound();
  }

  const mainImage = product.images[0];
  const defaultVariant =
    product.variants.find((variant) => variant.availableQuantity > 0) ?? product.variants[0];

  return (
    <div className="stack">
      <p className="muted">
        <Link href="/">Produtos</Link> / {product.name}
      </p>
      <div className="product-layout">
        <div className="product-image">
          {mainImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mainImage.url} alt={mainImage.altText ?? product.name} />
          ) : (
            <span>Sem imagem</span>
          )}
        </div>
        <div className="product-info stack">
          <p className="muted">{product.brand?.name ?? 'Varejão'}</p>
          <h1>{product.name}</h1>
          {product.description ? <p>{product.description}</p> : null}
          <div className="price-row">
            <span className="price">
              {defaultVariant
                ? formatMoney(defaultVariant.priceCents, defaultVariant.currency)
                : 'Indisponível'}
            </span>
            {defaultVariant?.compareAtPriceCents ? (
              <span className="compare">
                {formatMoney(defaultVariant.compareAtPriceCents, defaultVariant.currency)}
              </span>
            ) : null}
          </div>
          <span className={`pill ${product.available ? 'ok' : 'out'}`}>
            {product.available ? 'Disponível' : 'Indisponível no momento'}
          </span>
          {defaultVariant ? (
            <AddToCartForm
              variants={product.variants.map((variant) => ({
                id: variant.id,
                name: variant.name,
                availableQuantity: variant.availableQuantity,
                priceCents: variant.priceCents,
                currency: variant.currency
              }))}
              defaultVariantId={defaultVariant.id}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

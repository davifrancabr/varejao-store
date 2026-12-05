import Link from 'next/link';
import { cookies } from 'next/headers';

import { CartItemControls } from '@/components/cart-item-controls';
import { formatMoney } from '@/lib/format';
import { getApiBaseUrl } from '@/lib/format';

type CartResponse = {
  cart: {
    id: string;
    currency: string;
    itemCount: number;
    subtotalCents: number;
    items: Array<{
      variantId: string;
      productSlug: string;
      productName: string;
      variantName: string;
      quantity: number;
      unitPriceCents: number;
      lineTotalCents: number;
      currency: string;
      imageUrl: string | null;
      availableQuantity: number;
      isAvailable: boolean;
    }>;
  };
};

async function getCart(): Promise<CartResponse | null> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');

  try {
    const response = await fetch(`${getApiBaseUrl()}/v1/store/cart`, {
      headers: cookieHeader ? { cookie: cookieHeader } : {},
      cache: 'no-store'
    });
    if (!response.ok) return null;
    return (await response.json()) as CartResponse;
  } catch {
    return null;
  }
}

export default async function CartPage() {
  const data = await getCart();
  const cart = data?.cart;

  return (
    <div className="stack">
      <section className="hero">
        <h1>Carrinho</h1>
        <p>Revise os itens antes de finalizar a compra.</p>
      </section>

      {!cart || cart.items.length === 0 ? (
        <div className="empty">
          Seu carrinho está vazio. <Link href="/">Ver produtos</Link>
        </div>
      ) : (
        <>
          <div className="cart-list">
            {cart.items.map((item) => (
              <article className="cart-item" key={item.variantId}>
                <div className="stack" style={{ gap: 6 }}>
                  <Link href={`/products/${item.productSlug}`}>
                    <strong>{item.productName}</strong>
                  </Link>
                  <span className="muted">{item.variantName}</span>
                  <span className="muted">
                    {formatMoney(item.unitPriceCents, item.currency)} cada
                  </span>
                  {!item.isAvailable ? (
                    <span className="pill out">Indisponível no momento</span>
                  ) : null}
                </div>
                <div className="stack" style={{ gap: 8, alignItems: 'flex-end' }}>
                  <span className="price">{formatMoney(item.lineTotalCents, item.currency)}</span>
                  <CartItemControls variantId={item.variantId} quantity={item.quantity} />
                </div>
              </article>
            ))}
          </div>

          <div className="cart-summary">
            <div>
              <p className="muted" style={{ margin: 0 }}>
                {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'itens'}
              </p>
              <p className="price" style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
                Subtotal: {formatMoney(cart.subtotalCents, cart.currency)}
              </p>
            </div>
            <button className="button" type="button" disabled>
              Finalizar compra (em breve)
            </button>
          </div>
        </>
      )}
    </div>
  );
}

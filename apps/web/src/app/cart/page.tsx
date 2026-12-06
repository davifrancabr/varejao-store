import type { Route } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { ArrowLeft, ShoppingBag } from 'lucide-react';

import { CartItemControls } from '@/components/cart-item-controls';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatMoney, getApiBaseUrl } from '@/lib/format';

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
    .map(c => `${c.name}=${c.value}`)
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
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Continuar comprando
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Carrinho</h1>
        <p className="text-muted-foreground">Revise os itens antes de finalizar a compra.</p>
      </div>

      {!cart || cart.items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShoppingBag className="size-6" />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-medium">Seu carrinho está vazio</p>
              <p className="text-sm text-muted-foreground">
                Quando você adicionar produtos, eles aparecem aqui.
              </p>
            </div>
            <Button asChild>
              <Link href="/">Ver produtos</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          <Card>
            <CardHeader>
              <CardTitle className="font-serif text-2xl">Itens</CardTitle>
            </CardHeader>
            <CardContent className="space-y-0 p-0">
              {cart.items.map((item, index) => (
                <div key={item.variantId}>
                  {index > 0 ? <Separator /> : null}
                  <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-4">
                      <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.productName}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <Link
                          href={`/products/${item.productSlug}` as Route}
                          className="font-medium hover:underline"
                        >
                          {item.productName}
                        </Link>
                        <p className="text-sm text-muted-foreground">{item.variantName}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatMoney(item.unitPriceCents, item.currency)} cada
                        </p>
                        {!item.isAvailable ? (
                          <Badge variant="secondary">Indisponível no momento</Badge>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-col items-start gap-3 sm:items-end">
                      <p className="text-base font-semibold">
                        {formatMoney(item.lineTotalCents, item.currency)}
                      </p>
                      <CartItemControls variantId={item.variantId} quantity={item.quantity} />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="font-serif text-2xl">Resumo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Itens</span>
                <span>{cart.itemCount}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="font-medium">Subtotal</span>
                <span className="text-xl font-semibold">
                  {formatMoney(cart.subtotalCents, cart.currency)}
                </span>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                Frete e pagamento serão calculados nas próximas etapas do checkout.
              </p>
            </CardContent>
            <CardFooter>
              <Button className="w-full" type="button" disabled>
                Finalizar compra (em breve)
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  );
}

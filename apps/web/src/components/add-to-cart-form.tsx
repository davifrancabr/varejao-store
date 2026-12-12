'use client';

import { Minus, Plus, ShoppingCart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/lib/format';

type Variant = {
  id: string;
  name: string;
  availableQuantity: number;
  priceCents: number;
  currency: string;
};

export function AddToCartForm({
  variants,
  defaultVariantId
}: Readonly<{
  variants: Variant[];
  defaultVariantId: string;
}>) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(defaultVariantId);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const selected = variants.find(variant => variant.id === variantId) ?? variants[0];
  const maxQuantity = Math.max(0, Math.min(99, selected?.availableQuantity ?? 0));
  const canBuy = maxQuantity > 0;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const response = await fetch('/api/cart/items', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ variantId, quantity })
    });

    if (!response.ok) {
      let text = 'Não foi possível adicionar ao carrinho. Tente novamente.';
      try {
        const data = (await response.json()) as {
          detail?: string;
          errors?: Array<{ message?: string }>;
        };
        text = data.errors?.[0]?.message ?? data.detail ?? text;
      } catch {
        // ignore parse errors
      }
      setMessage({ type: 'error', text });
      return;
    }

    setMessage({ type: 'success', text: 'Produto adicionado ao carrinho.' });
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      {variants.length > 1 ? (
        <div className="space-y-2">
          <Label htmlFor="variant">Variação</Label>
          <select
            id="variant"
            value={variantId}
            onChange={event => {
              setVariantId(event.target.value);
              setQuantity(1);
            }}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {variants.map(variant => (
              <option key={variant.id} value={variant.id} disabled={variant.availableQuantity <= 0}>
                {variant.name} - {formatMoney(variant.priceCents, variant.currency)}
                {variant.availableQuantity <= 0 ? ' (indisponível)' : ''}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="quantity">Quantidade</Label>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Diminuir quantidade"
            onClick={() => setQuantity(q => Math.max(1, q - 1))}
            disabled={quantity <= 1}
          >
            <Minus className="size-4" />
          </Button>
          <input
            id="quantity"
            type="number"
            min={1}
            max={Math.max(1, maxQuantity)}
            value={quantity}
            onChange={event => {
              const next = Number(event.target.value || 1);
              setQuantity(Math.min(Math.max(1, next), Math.max(1, maxQuantity)));
            }}
            className="h-10 w-20 rounded-md border border-input bg-background px-3 py-2 text-center text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Aumentar quantidade"
            onClick={() => setQuantity(q => Math.min(Math.max(1, maxQuantity), q + 1))}
            disabled={quantity >= Math.max(1, maxQuantity)}
          >
            <Plus className="size-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {maxQuantity > 0 ? `${maxQuantity} disponível(is)` : 'Sem estoque'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!canBuy || isPending} className="min-w-52">
          <ShoppingCart className="size-4" />
          {isPending ? 'Adicionando...' : 'Adicionar ao carrinho'}
        </Button>
        {message ? (
          <p
            className={
              message.type === 'error' ? 'text-sm text-destructive' : 'text-sm text-primary'
            }
          >
            {message.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}

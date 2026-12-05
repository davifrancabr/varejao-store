'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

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
}: {
  variants: Variant[];
  defaultVariantId: string;
}) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(defaultVariantId);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selected = variants.find((variant) => variant.id === variantId) ?? variants[0];
  const canBuy = (selected?.availableQuantity ?? 0) > 0;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const response = await fetch('/api/cart/items', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ variantId, quantity })
    });

    if (!response.ok) {
      setMessage('Não foi possível adicionar ao carrinho. Tente novamente.');
      return;
    }

    setMessage('Produto adicionado ao carrinho.');
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      {variants.length > 1 ? (
        <label className="stack" style={{ gap: 4 }}>
          <span className="muted">Variação</span>
          <select
            value={variantId}
            onChange={(event) => setVariantId(event.target.value)}
            style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)' }}
          >
            {variants.map((variant) => (
              <option key={variant.id} value={variant.id} disabled={variant.availableQuantity <= 0}>
                {variant.name} - {formatMoney(variant.priceCents, variant.currency)}
                {variant.availableQuantity <= 0 ? ' (indisponível)' : ''}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="stack" style={{ gap: 4, maxWidth: 140 }}>
        <span className="muted">Quantidade</span>
        <input
          type="number"
          min={1}
          max={99}
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value || 1))}
          style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)' }}
        />
      </label>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="button" type="submit" disabled={!canBuy || isPending}>
          {isPending ? 'Adicionando...' : 'Adicionar ao carrinho'}
        </button>
        {message ? <span className="muted">{message}</span> : null}
      </div>
    </form>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

export function CartItemControls({ variantId, quantity }: { variantId: string; quantity: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function update(nextQuantity: number) {
    setError(null);
    const response = await fetch(`/api/cart/items/${variantId}`, {
      method: nextQuantity === 0 ? 'DELETE' : 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: nextQuantity === 0 ? undefined : JSON.stringify({ quantity: nextQuantity })
    });
    if (!response.ok) {
      setError('Não foi possível atualizar.');
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button
          className="button secondary"
          type="button"
          disabled={isPending}
          onClick={() => update(quantity - 1)}
        >
          -
        </button>
        <span>{quantity}</span>
        <button
          className="button secondary"
          type="button"
          disabled={isPending}
          onClick={() => update(quantity + 1)}
        >
          +
        </button>
        <button
          className="button secondary"
          type="button"
          disabled={isPending}
          onClick={() => update(0)}
        >
          Remover
        </button>
      </div>
      {error ? <span className="muted">{error}</span> : null}
    </div>
  );
}

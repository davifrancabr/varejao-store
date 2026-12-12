'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

export function CartItemControls({
  variantId,
  quantity
}: Readonly<{ variantId: string; quantity: number }>) {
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
      let text = 'Não foi possível atualizar o item.';
      try {
        const data = (await response.json()) as {
          detail?: string;
          errors?: Array<{ message?: string }>;
        };
        text = data.errors?.[0]?.message ?? data.detail ?? text;
      } catch {
        // ignore
      }
      setError(text);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          type="button"
          aria-label="Diminuir quantidade"
          disabled={isPending}
          onClick={() => update(quantity - 1)}
        >
          <Minus className="size-4" />
        </Button>
        <span className="w-8 text-center text-sm font-medium">{quantity}</span>
        <Button
          variant="outline"
          size="icon"
          type="button"
          aria-label="Aumentar quantidade"
          disabled={isPending}
          onClick={() => update(quantity + 1)}
        >
          <Plus className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          type="button"
          aria-label="Remover item"
          disabled={isPending}
          onClick={() => update(0)}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

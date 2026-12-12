import { ShoppingBag, Store } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { CartMergeOnMount } from '@/components/cart-merge-on-mount';
import { Button } from '@/components/ui/button';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Varejão Store',
    template: '%s | Varejão Store'
  },
  description: 'Vitrine da loja Varejão: produtos, preços e disponibilidade.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="min-h-screen">
          <CartMergeOnMount />
          <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
            <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
              <Link
                href="/"
                className="flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight text-foreground"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Store className="size-5" />
                </span>{' '}
                Varejão
              </Link>
              <nav className="flex items-center gap-2" aria-label="Principal">
                <Button asChild variant="ghost">
                  <Link href="/">Produtos</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/cart" className="gap-2">
                    <ShoppingBag className="size-4" />
                    Carrinho
                  </Link>
                </Button>
              </nav>
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
          <footer className="border-t py-8">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 text-sm text-muted-foreground sm:px-6 sm:flex-row sm:items-center sm:justify-between">
              <p>Varejão Store</p>
              <p>Preços e disponibilidade atualizados pela loja.</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}

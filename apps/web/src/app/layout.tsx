import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Varejão Store',
    template: '%s | Varejão Store'
  },
  description: 'Vitrine da loja Varejão: produtos, preços e disponibilidade.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="topbar">
          <div className="topbar-inner">
            <Link className="brand" href="/">
              Varejão
            </Link>
            <nav className="nav" aria-label="Principal">
              <Link href="/">Produtos</Link>
              <Link href="/cart">Carrinho</Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}

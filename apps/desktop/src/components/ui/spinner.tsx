import { LoaderCircle } from 'lucide-react';

export function Spinner({ label = 'Carregando' }: { label?: string }) {
  return (
    <div className="spinner" role="status" aria-label={label}>
      <LoaderCircle className="button-spinner" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  );
}

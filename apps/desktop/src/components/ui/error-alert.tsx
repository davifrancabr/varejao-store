import { CircleAlert, X } from 'lucide-react';

export function ErrorAlert({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div className="alert alert-error" role="alert">
      <CircleAlert className="alert-icon" aria-hidden="true" />
      <p>{message}</p>
      {onDismiss ? (
        <button type="button" className="icon-button" onClick={onDismiss} aria-label="Fechar aviso">
          <X aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

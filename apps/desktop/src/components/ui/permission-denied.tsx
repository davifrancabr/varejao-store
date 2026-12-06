import { ShieldAlert } from 'lucide-react';

export function PermissionDenied({
  message = 'Seu perfil não tem permissão para acessar esta área.'
}: {
  message?: string;
}) {
  return (
    <div className="permission-denied">
      <ShieldAlert className="permission-icon" aria-hidden="true" />
      <h2>Acesso restrito</h2>
      <p>{message}</p>
    </div>
  );
}

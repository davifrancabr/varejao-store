import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="permission-denied">
      <Compass className="permission-icon" aria-hidden="true" />
      <h2>Página não encontrada</h2>
      <p>O endereço acessado não existe no back-office.</p>
      <Link to="/dashboard" className="button button-primary button-md">
        Voltar para a visão geral
      </Link>
    </div>
  );
}

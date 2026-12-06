import { LockKeyhole, LogIn, Mail, Store } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { apiBaseUrl } from '@/lib/config';
import { getErrorMessage } from '@/lib/error-messages';
import { useSession } from '@/session/session-context';

const credentialsSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres.')
});

export function LoginPage() {
  const { signIn, error: restoreError, clearError } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = credentialsSchema.safeParse({ email, password });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Confira os dados informados.');
      return;
    }

    setIsSubmitting(true);

    try {
      await signIn(parsed.data.email, parsed.data.password);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-panel">
        <div className="auth-brand">
          <span className="brand-mark brand-mark-large" aria-hidden="true">
            V
          </span>
          <div>
            <p className="brand-name">Varejão</p>
            <p className="brand-subtitle">Back-office</p>
          </div>
        </div>

        <div className="auth-copy">
          <p className="eyebrow">Acesso restrito</p>
          <h1>Entre com sua conta de funcionário</h1>
          <p className="page-description">
            Catálogo, estoque e operação da loja em um só lugar. O acesso é liberado conforme o
            perfil do usuário.
          </p>
        </div>

        {restoreError ? <ErrorAlert message={restoreError} onDismiss={clearError} /> : null}

        {formError ? <ErrorAlert message={formError} /> : null}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <Field label="E-mail" htmlFor="email">
            <div className="input-with-icon">
              <Mail aria-hidden="true" />
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="voce@varejao.com.br"
                value={email}
                onChange={event => setEmail(event.target.value)}
                required
              />
            </div>
          </Field>

          <Field label="Senha" htmlFor="password">
            <div className="input-with-icon">
              <LockKeyhole aria-hidden="true" />
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={event => setPassword(event.target.value)}
                required
              />
            </div>
          </Field>

          <Button type="submit" isLoading={isSubmitting} className="auth-submit">
            <LogIn aria-hidden="true" />
            Entrar
          </Button>
        </form>

        <footer className="auth-footer">
          <Store aria-hidden="true" />
          <span>API: {apiBaseUrl}</span>
        </footer>
      </div>
    </div>
  );
}

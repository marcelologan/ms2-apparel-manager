import { FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { Button, Input } from '../components/ui';
import { useAuth } from '../contexts/auth-context';
import { useToast } from '../contexts/toast-context';
import { ApiError } from '../services/api';

interface LocationState {
  from?: {
    pathname?: string;
  };
}

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const state = location.state as LocationState | null;
  const redirectTarget =
    state?.from?.pathname && state.from.pathname !== '/login'
      ? state.from.pathname
      : '/dashboard';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError('Informe seu e-mail e senha para entrar.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      const authenticatedUser = await login(trimmedEmail, password);
      showToast({
        type: 'success',
        message: `Bem-vindo(a), ${authenticatedUser.name}.`,
      });
      navigate(redirectTarget, { replace: true });
    } catch (error: unknown) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Não foi possível conectar ao servidor. Tente novamente.';
      setFormError(message);
      showToast({
        type: 'error',
        title: 'Falha na autenticação',
        message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4 py-10 font-sans text-ink-primary">
      <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-sm font-bold tracking-wider text-on-brand">
            MS²
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink-primary">
              MS² Apparel Manager
            </h1>
            <p className="text-xs text-ink-secondary">
              Planejamento e Controle da Produção
            </p>
          </div>
        </div>

        <div className="mt-6 border-t border-subtle pt-6">
          <h2 className="text-base font-semibold text-ink-primary">
            Acessar o sistema
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Entre com suas credenciais corporativas para continuar.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <Input
              label="E-mail"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="nome@empresa.com.br"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
              required
            />

            <Input
              label="Senha"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              required
            />

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-status-danger/40 bg-status-danger/10 px-3 py-2.5 text-xs text-status-danger"
              >
                {formError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              leftIcon={<LockKeyhole className="h-4 w-4" aria-hidden="true" />}
              className="w-full"
            >
              Entrar
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

import type { SessionUser } from '@varejao-store/contracts/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';

import { getCurrentUser, signIn as signInRequest, signOut as signOutRequest } from '@/lib/auth-api';
import { getErrorMessage } from '@/lib/error-messages';
import { clearSessionToken, loadSessionToken, saveSessionToken } from '@/lib/vault';

type SessionStatus = 'loading' | 'anonymous' | 'authenticated';

type SessionState = {
  status: SessionStatus;
  user: SessionUser | null;
  token: string | null;
  error: string | null;
};

type SessionContextValue = SessionState & {
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const initialState: SessionState = {
  status: 'loading',
  user: null,
  token: null,
  error: null
};

export function SessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [state, setState] = useState<SessionState>(initialState);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function restoreSession() {
      try {
        const token = await loadSessionToken();

        if (cancelled) {
          return;
        }

        if (!token) {
          setState({ status: 'anonymous', user: null, token: null, error: null });
          return;
        }

        const user = await getCurrentUser(token, controller.signal);

        if (!cancelled) {
          setState({ status: 'authenticated', user, token, error: null });
        }
      } catch (error) {
        if (cancelled || controller.signal.aborted) {
          return;
        }

        await clearSessionToken().catch(() => undefined);

        if (!cancelled) {
          setState({
            status: 'anonymous',
            user: null,
            token: null,
            error: getErrorMessage(error)
          });
        }
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await signInRequest(email, password);
    await saveSessionToken(result.token);
    setState({ status: 'authenticated', user: result.user, token: result.token, error: null });
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (state.token) {
        await signOutRequest(state.token);
      }
    } catch {
      // Local sign-out must still succeed when the API session is already gone.
    } finally {
      await clearSessionToken().catch(() => undefined);
      setState({ status: 'anonymous', user: null, token: null, error: null });
    }
  }, [state.token]);

  const clearError = useCallback(() => {
    setState(current => ({ ...current, error: null }));
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({ ...state, signIn, signOut, clearError }),
    [state, signIn, signOut, clearError]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error('useSession must be used inside SessionProvider');
  }

  return context;
}

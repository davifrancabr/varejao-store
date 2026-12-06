import { sessionUserSchema, type SessionUser } from '@varejao-store/contracts/auth';
import { z } from 'zod';

import { parseApiResponse, sendApiRequest } from './api-client';

const signInResponseSchema = z.object({
  token: z.string().min(1).optional(),
  user: sessionUserSchema,
  redirect: z.boolean().optional(),
  twoFactorRedirect: z.boolean().optional()
});

const currentUserResponseSchema = z.object({
  user: sessionUserSchema
});

export type SignInResult = {
  token: string;
  user: SessionUser;
};

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const response = await sendApiRequest('/v1/auth/sign-in/email', {
    method: 'POST',
    body: { email, password }
  });

  const headerToken = response.headers.get('set-auth-token')?.trim() ?? null;
  const payload = signInResponseSchema.parse(await parseApiResponse(response));
  const token = headerToken ?? payload.token ?? null;

  if (!token) {
    throw new Error('A API não retornou o token da sessão. Verifique o plugin bearer.');
  }

  return { token, user: payload.user };
}

export async function getCurrentUser(token: string, signal?: AbortSignal): Promise<SessionUser> {
  const response = await sendApiRequest('/v1/store/me', { token, signal });
  const payload = currentUserResponseSchema.parse(await parseApiResponse(response));

  return payload.user;
}

export async function signOut(token: string): Promise<void> {
  await sendApiRequest('/v1/auth/sign-out', { method: 'POST', token });
}

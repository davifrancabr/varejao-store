import { randomUUID } from 'node:crypto';

import type { UserRole } from '@varejao-store/contracts/auth';
import { users } from '@varejao-store/db';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';

export type TestSession = {
  userId: string;
  token: string;
  email: string;
};

/**
 * Creates a real better-auth user/session through the configured auth
 * instance (no auth mocking) and then assigns the requested role directly in
 * the database, which is how roles are managed by an administrator.
 */
export async function createSession(app: FastifyInstance, role: UserRole): Promise<TestSession> {
  const email = `integration-${role}-${randomUUID()}@example.test`;
  const password = 'Integration-Password-123';

  const result = await app.auth.api.signUpEmail({
    body: { name: `Integration ${role}`, email, password }
  });

  let token = result.token;

  if (!token) {
    const signedIn = await app.auth.api.signInEmail({ body: { email, password } });
    token = signedIn.token;
  }

  if (!token) {
    throw new Error('better-auth did not return a session token');
  }

  await app.db.update(users).set({ role }).where(eq(users.id, result.user.id));

  return { userId: result.user.id, token, email };
}

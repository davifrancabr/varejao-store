import type { Database } from '@varejao-store/db';

import type { Env } from '../env';
import type { Auth } from '../lib/auth';

declare module 'fastify' {
  interface FastifyInstance {
    auth: Auth;
    db: Database;
    config: Env;
  }
}

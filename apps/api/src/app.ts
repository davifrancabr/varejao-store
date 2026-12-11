import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import { createDatabase } from '@varejao-store/db';
import Fastify, { type FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';

import { loadEnv, type Env } from './env';
import { createAuth } from './lib/auth';
import { adminRoutes } from './modules/admin-routes';
import { authRoutes } from './modules/auth-routes';
import { adminCatalogRoutes } from './modules/catalog/routes';
import { healthRoutes } from './modules/health-routes';
import { adminStockRoutes } from './modules/stock/routes';
import { storefrontRoutes } from './modules/storefront/routes';
import { storeRoutes } from './modules/store-routes';
import { registerErrorHandlers } from './plugins/error-handlers';

const redactPaths = ['req.headers.authorization', 'req.headers.cookie', 'res.headers.set-cookie'];

export async function buildApp(env: Env = loadEnv()): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      env.NODE_ENV === 'development'
        ? {
            level: env.LOG_LEVEL,
            redact: redactPaths,
            transport: {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'SYS:standard',
                ignore: 'pid,hostname'
              }
            }
          }
        : {
            level: env.LOG_LEVEL,
            redact: redactPaths
          },
    trustProxy: env.NODE_ENV === 'production',
    genReqId: () => randomUUID()
  });

  registerErrorHandlers(app);

  await app.register(helmet);
  await app.register(cookie);

  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'If-Match',
      'X-Request-Id'
    ],
    exposedHeaders: ['X-Request-Id', 'Set-Auth-Token', 'Idempotency-Replayed'],
    maxAge: 86_400
  });

  const database = createDatabase(env.DATABASE_URL);
  const auth = createAuth({ db: database.db, env });

  app.decorate('config', env);
  app.decorate('db', database.db);
  app.decorate('auth', auth);

  app.addHook('onClose', async () => {
    await database.close();
  });

  await app.register(authRoutes, { env });
  await app.register(healthRoutes);
  await app.register(storeRoutes);
  await app.register(storefrontRoutes);
  await app.register(adminRoutes);
  await app.register(adminCatalogRoutes);
  await app.register(adminStockRoutes);

  return app;
}

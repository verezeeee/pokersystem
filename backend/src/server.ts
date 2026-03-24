import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { prismaPlugin } from './plugins/prisma';
import { authPlugin } from './plugins/auth';
import { authRoutes } from './modules/auth/auth.routes';
import { clubsRoutes } from './modules/clubs/clubs.routes';
import { tablesRoutes } from './modules/tables/tables.routes';
import { transactionsRoutes } from './modules/transactions/transactions.routes';
import { playersRoutes } from './modules/players/players.routes';
import { paymentsRoutes } from './modules/payments/payments.routes';
import { reportsRoutes } from './modules/reports/reports.routes';

const server = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    transport:
      process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
  },
});

async function buildApp() {
  // CORS
  await server.register(cors, {
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  // Rate limit
  await server.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // JWT
  await server.register(jwt, {
    secret: process.env.JWT_SECRET || 'changeme-in-production',
    sign: { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  });

  // Prisma
  await server.register(prismaPlugin);

  // Auth Plugin (adds authenticate decorator)
  await server.register(authPlugin);

  // Routes
  await server.register(authRoutes, { prefix: '/auth' });
  await server.register(clubsRoutes, { prefix: '/clubs' });
  await server.register(tablesRoutes, { prefix: '/tables' });
  await server.register(transactionsRoutes, { prefix: '/sessions' });
  await server.register(playersRoutes, { prefix: '/players' });
  await server.register(paymentsRoutes, { prefix: '/payments' });
  await server.register(reportsRoutes, { prefix: '/reports' });

  // Health check
  server.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  return server;
}

async function start() {
  try {
    const app = await buildApp();
    const port = parseInt(process.env.PORT || '3000', 10);
    await app.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 Poker System API running on port ${port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

export { buildApp };

if (require.main === module) {
  start();
}

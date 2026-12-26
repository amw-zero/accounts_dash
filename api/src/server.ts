import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import staticFiles from '@fastify/static';

import { linkTokenRoutes } from './routes/link-token.js';
import { exchangeRoutes } from './routes/exchange.js';
import { itemRoutes } from './routes/items.js';
import { accountRoutes } from './routes/accounts.js';
import { transactionRoutes } from './routes/transactions.js';
import { categoryRoutes } from './routes/categories.js';
import { prisma } from './db/client.js';

const app = Fastify({ logger: true, ajv: { customOptions: { coerceTypes: false } } });
const production = process.env.NODE_ENV === 'production';

if (production) {
  const origin = process.env.APP_ORIGIN;
  if (!origin || !origin.startsWith('https://') || new URL(origin).origin !== origin) {
    throw new Error('APP_ORIGIN must be the public-facing HTTPS origin, without a trailing slash');
  }

  app.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0];
    if (path !== '/api' && !path.startsWith('/api/')) return;

    reply.header('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.headers.origin !== origin) {
      return reply.code(403).send({ error: 'Invalid request origin' });
    }
  });

  await app.register(staticFiles, {
    root: fileURLToPath(new URL('../public/', import.meta.url)),
    wildcard: false,
    index: false,
  });
  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?')[0];
    const page = path !== '/api' && !path.startsWith('/api/') && !path.startsWith('/assets/');
    if (page && ['GET', 'HEAD'].includes(request.method)
      && (path === '/' || request.headers.accept?.includes('text/html'))) {
      return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
    }
    return reply.code(404).send({ error: 'Not found' });
  });
} else {
  await app.register(cors, {
    origin: process.env.CORS_ORIGIN?.split(',') ?? true,
  });
}

app.setErrorHandler((error, request, reply) => {
  if (error instanceof Error && 'validation' in error && error.validation && 'validationContext' in error) {
    switch (error.validationContext) {
      case 'body':
        return reply.code(400).send({ error: 'Invalid body', issues: error.validation });
      case 'querystring':
        return reply.code(400).send({ error: 'Invalid query', issues: error.validation });
      default:
        return reply.code(400).send({ error: 'Invalid request' });
    }
  }
  const status = (error as { statusCode?: number }).statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return reply.code(status).send({ error: 'Request rejected' });
  }
  request.log.error('Request failed');
  return reply.code(500).send({ error: 'Request failed' });
});

app.get('/api/health', async () => ({ ok: true }));

await app.register(linkTokenRoutes);
await app.register(exchangeRoutes);
await app.register(itemRoutes);
await app.register(accountRoutes);
await app.register(transactionRoutes);
await app.register(categoryRoutes);

app.addHook('onClose', async () => {
  await prisma.$disconnect();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().catch(() => {
      app.log.error('Shutdown failed');
      process.exitCode = 1;
    });
  });
}

const port = Number(process.env.PORT ?? 4000);
const host = '0.0.0.0';

app.listen({ port, host }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});

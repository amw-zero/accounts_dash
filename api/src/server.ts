import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';

import { linkTokenRoutes } from './routes/link-token.js';
import { exchangeRoutes } from './routes/exchange.js';
import { itemRoutes } from './routes/items.js';
import { accountRoutes } from './routes/accounts.js';
import { transactionRoutes } from './routes/transactions.js';
import { categoryRoutes } from './routes/categories.js';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: process.env.CORS_ORIGIN?.split(',') ?? true,
});

app.get('/api/health', async () => ({ ok: true }));

await app.register(linkTokenRoutes);
await app.register(exchangeRoutes);
await app.register(itemRoutes);
await app.register(accountRoutes);
await app.register(transactionRoutes);
await app.register(categoryRoutes);

const port = Number(process.env.PORT ?? 4000);
const host = '0.0.0.0';

app.listen({ port, host }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db/client.js';
import { refreshAccounts, syncTransactions } from '../plaid/sync.js';
import { plaid } from '../plaid/client.js';
import { decrypt } from '../crypto.js';

export async function itemRoutes(app: FastifyInstance) {
  app.get('/api/items', async () => {
    const items = await prisma.item.findMany({
      select: {
        id: true,
        institutionId: true,
        institutionName: true,
        createdAt: true,
        accounts: { select: { id: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return { items: items.map((i) => ({ ...i, accountCount: i.accounts.length, accounts: undefined })) };
  });

  app.post('/api/items/:id/refresh', async (req, reply) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    try {
      await refreshAccounts(id);
      const result = await syncTransactions(id);
      return { ok: true, ...result };
    } catch (err: unknown) {
      req.log.error({ err }, 'refresh failed');
      reply.code(500);
      return { ok: false, error: (err as Error).message };
    }
  });

  app.post('/api/refresh-all', async (req) => {
    const items = await prisma.item.findMany({ select: { id: true } });
    let added = 0;
    let modified = 0;
    let removed = 0;
    for (const it of items) {
      try {
        await refreshAccounts(it.id);
        const r = await syncTransactions(it.id);
        added += r.added;
        modified += r.modified;
        removed += r.removed;
      } catch (err) {
        req.log.error({ err, itemId: it.id }, 'refresh failed for item');
      }
    }
    return { ok: true, items: items.length, added, modified, removed };
  });

  app.delete('/api/items/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const item = await prisma.item.findUnique({ where: { id } });
    if (!item) return { ok: true };
    // Best-effort remove on Plaid side
    try {
      await plaid.itemRemove({ access_token: decrypt(item.accessTokenEnc) });
    } catch (err) {
      req.log.warn({ err }, 'plaid itemRemove failed (continuing)');
    }
    await prisma.item.delete({ where: { id } });
    return { ok: true };
  });
}

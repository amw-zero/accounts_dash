import type { FastifyInstance } from 'fastify';
import { idParams, type IdParams } from './id-params.js';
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

  app.post<{ Params: IdParams }>('/api/items/:id/refresh', { schema: { params: idParams } }, async (req, reply) => {
    const { id } = req.params;
    try {
      await refreshAccounts(id);
      const result = await syncTransactions(id);
      return { ok: true, ...result };
    } catch {
      req.log.error('refresh failed');
      reply.code(500);
      return { ok: false, error: 'Could not refresh this account' };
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
      } catch {
        req.log.error({ itemId: it.id }, 'refresh failed for item');
      }
    }
    return { ok: true, items: items.length, added, modified, removed };
  });

  app.delete<{ Params: IdParams }>('/api/items/:id', { schema: { params: idParams } }, async (req) => {
    const { id } = req.params;
    const item = await prisma.item.findUnique({ where: { id } });
    if (!item) return { ok: true };
    // Best-effort remove on Plaid side
    try {
      await plaid.itemRemove({ access_token: decrypt(item.accessTokenEnc) });
    } catch {
      req.log.warn('plaid itemRemove failed (continuing)');
    }
    await prisma.item.delete({ where: { id } });
    return { ok: true };
  });
}

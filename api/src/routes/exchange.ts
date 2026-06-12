import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { plaid } from '../plaid/client.js';
import { prisma } from '../db/client.js';
import { encrypt } from '../crypto.js';
import { refreshAccounts, syncTransactions } from '../plaid/sync.js';

const Body = z.object({
  publicToken: z.string().min(1),
  institutionId: z.string().optional(),
  institutionName: z.string().optional(),
});

export async function exchangeRoutes(app: FastifyInstance) {
  app.post('/api/exchange', async (req, reply) => {
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: 'Invalid body', issues: parsed.error.issues };
    }
    const { publicToken, institutionId, institutionName } = parsed.data;

    const ex = await plaid.itemPublicTokenExchange({ public_token: publicToken });
    const accessToken = ex.data.access_token;
    const plaidItemId = ex.data.item_id;

    const item = await prisma.item.upsert({
      where: { plaidItemId },
      create: {
        plaidItemId,
        accessTokenEnc: encrypt(accessToken),
        institutionId: institutionId ?? null,
        institutionName: institutionName ?? null,
      },
      update: {
        accessTokenEnc: encrypt(accessToken),
        institutionId: institutionId ?? null,
        institutionName: institutionName ?? null,
      },
    });

    // Best-effort initial fetch. Failures here shouldn't kill the link flow.
    try {
      await refreshAccounts(item.id);
      await syncTransactions(item.id);
    } catch (err) {
      req.log.error({ err }, 'initial sync failed');
    }

    return { itemId: item.id };
  });
}

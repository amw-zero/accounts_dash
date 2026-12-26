import type { FastifyInstance } from 'fastify';
import { plaid } from '../plaid/client.js';
import { prisma } from '../db/client.js';
import { encrypt } from '../crypto.js';
import { refreshAccounts, syncTransactions } from '../plaid/sync.js';

type ExchangeBody = { publicToken: string; institutionId?: string; institutionName?: string };

const exchangeBody = {
  type: 'object',
  required: ['publicToken'],
  properties: {
    publicToken: { type: 'string', minLength: 1 },
    institutionId: { type: 'string' },
    institutionName: { type: 'string' },
  },
  additionalProperties: false,
};

export async function exchangeRoutes(app: FastifyInstance) {
  app.post<{ Body: ExchangeBody }>('/api/exchange', { schema: { body: exchangeBody } }, async (req) => {
    const { publicToken, institutionId, institutionName } = req.body;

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
    } catch {
      req.log.error('initial sync failed');
    }

    return { itemId: item.id };
  });
}

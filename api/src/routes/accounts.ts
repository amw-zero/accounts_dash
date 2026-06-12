import type { FastifyInstance } from 'fastify';
import { prisma } from '../db/client.js';

export async function accountRoutes(app: FastifyInstance) {
  app.get('/api/accounts', async () => {
    const accounts = await prisma.account.findMany({
      include: {
        item: { select: { institutionName: true } },
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    return {
      accounts: accounts.map((a) => ({
        id: a.id,
        name: a.name,
        officialName: a.officialName,
        mask: a.mask,
        type: a.type,
        subtype: a.subtype,
        currentBalance: a.currentBalance,
        availableBalance: a.availableBalance,
        isoCurrencyCode: a.isoCurrencyCode,
        institutionName: a.item.institutionName,
        updatedAt: a.updatedAt,
      })),
    };
  });
}

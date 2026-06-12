import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/client.js';

const Query = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  accountId: z.string().optional(),
  categoryId: z.string().optional(),
  plaidCategory: z.string().optional(),
  search: z.string().optional(),
  minAmount: z.coerce.number().optional(),
  maxAmount: z.coerce.number().optional(),
  limit: z.coerce.number().min(1).max(500).optional().default(100),
  offset: z.coerce.number().min(0).optional().default(0),
});

export async function transactionRoutes(app: FastifyInstance) {
  app.get('/api/transactions', async (req, reply) => {
    const parsed = Query.safeParse(req.query);
    if (!parsed.success) {
      reply.code(400);
      return { error: 'Invalid query', issues: parsed.error.issues };
    }
    const q = parsed.data;

    const where: Prisma.TransactionWhereInput = {};
    if (q.startDate || q.endDate) {
      where.date = {};
      if (q.startDate) where.date.gte = new Date(q.startDate);
      if (q.endDate) where.date.lte = new Date(q.endDate);
    }
    if (q.accountId) where.accountId = q.accountId;
    if (q.categoryId) where.customCategoryId = q.categoryId;
    if (q.plaidCategory) where.plaidCategory = q.plaidCategory;
    if (q.minAmount !== undefined || q.maxAmount !== undefined) {
      where.amount = {};
      if (q.minAmount !== undefined) where.amount.gte = q.minAmount;
      if (q.maxAmount !== undefined) where.amount.lte = q.maxAmount;
    }
    if (q.search) {
      where.OR = [
        { name: { contains: q.search } },
        { merchantName: { contains: q.search } },
      ];
    }

    const [rows, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { date: 'desc' },
        take: q.limit,
        skip: q.offset,
        include: {
          account: {
            select: { id: true, name: true, mask: true, item: { select: { institutionName: true } } },
          },
          customCategory: { select: { id: true, name: true, color: true } },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return {
      total,
      limit: q.limit,
      offset: q.offset,
      transactions: rows.map((t) => ({
        id: t.id,
        date: t.date,
        name: t.name,
        merchantName: t.merchantName,
        amount: t.amount,
        isoCurrencyCode: t.isoCurrencyCode,
        pending: t.pending,
        plaidCategory: t.plaidCategory,
        plaidDetailCategory: t.plaidDetailCategory,
        customCategory: t.customCategory,
        notes: t.notes,
        account: {
          id: t.account.id,
          name: t.account.name,
          mask: t.account.mask,
          institutionName: t.account.item.institutionName,
        },
      })),
    };
  });

  const PatchBody = z.object({
    customCategoryId: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
  });
  app.patch('/api/transactions/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const parsed = PatchBody.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: 'Invalid body', issues: parsed.error.issues };
    }
    const updated = await prisma.transaction.update({
      where: { id },
      data: parsed.data,
    });
    return { id: updated.id };
  });
}

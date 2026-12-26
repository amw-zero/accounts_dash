import type { FastifyInstance, FastifyRequest } from 'fastify';
import { idParams, type IdParams } from './id-params.js';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/client.js';

type FilterQuery = {
  startDate?: string;
  endDate?: string;
  accountId?: string;
  categoryId?: string;
  plaidCategory?: string;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
};

type PageQuery = FilterQuery & { limit: number; offset: number };
type PatchBody = { customCategoryId?: string | null; notes?: string | null };

const filterQuery = {
  type: 'object',
  properties: {
    startDate: { type: 'string' },
    endDate: { type: 'string' },
    accountId: { type: 'string' },
    categoryId: { type: 'string' },
    plaidCategory: { type: 'string' },
    search: { type: 'string' },
    minAmount: { type: 'number' },
    maxAmount: { type: 'number' },
  },
  additionalProperties: false,
};

const pageQuery = {
  ...filterQuery,
  properties: {
    ...filterQuery.properties,
    limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 },
    offset: { type: 'integer', minimum: 0, default: 0 },
  },
};

const patchBody = {
  type: 'object',
  properties: {
    customCategoryId: { type: 'string', nullable: true },
    notes: { type: 'string', nullable: true },
  },
  additionalProperties: false,
};

async function parseNumericQuery(request: FastifyRequest) {
  // Query values arrive as strings. Keep coercion disabled for JSON bodies.
  const query = request.query as Record<string, unknown>;
  for (const field of ['minAmount', 'maxAmount', 'limit', 'offset']) {
    const value = query[field];
    if (typeof value === 'string') query[field] = Number(value);
  }
}

function buildWhere(q: FilterQuery): Prisma.TransactionWhereInput {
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
  return where;
}

export async function transactionRoutes(app: FastifyInstance) {
  app.get<{ Querystring: FilterQuery }>('/api/transactions/summary', {
    schema: { querystring: filterQuery },
    preValidation: parseNumericQuery,
  }, async (req) => {
    const baseWhere = buildWhere(req.query);
    const spendingWhere: Prisma.TransactionWhereInput = { AND: [baseWhere, { amount: { gt: 0 } }] };

    const [agg, groups] = await Promise.all([
      prisma.transaction.aggregate({
        where: spendingWhere,
        _sum: { amount: true },
      }),
      prisma.transaction.groupBy({
        by: ['plaidCategory'],
        where: spendingWhere,
        _sum: { amount: true },
        _count: { _all: true },
        orderBy: { _sum: { amount: 'desc' } },
      }),
    ]);

    return {
      totalSpent: agg._sum.amount ?? 0,
      categoryBreakdown: groups.map((g) => ({
        category: g.plaidCategory,
        amount: g._sum.amount ?? 0,
        count: g._count._all,
      })),
    };
  });

  app.get<{ Querystring: PageQuery }>('/api/transactions', {
    schema: { querystring: pageQuery },
    preValidation: parseNumericQuery,
  }, async (req) => {
    const q = req.query;
    const where = buildWhere(q);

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

  app.patch<{ Params: IdParams; Body: PatchBody }>('/api/transactions/:id', {
    schema: { params: idParams, body: patchBody },
  }, async (req) => {
    const { id } = req.params;
    const updated = await prisma.transaction.update({
      where: { id },
      data: req.body,
    });
    return { id: updated.id };
  });
}

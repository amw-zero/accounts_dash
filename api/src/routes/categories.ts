import type { FastifyInstance } from 'fastify';
import { idParams, type IdParams } from './id-params.js';
import { prisma } from '../db/client.js';

type CreateBody = { name: string; color?: string };
type UpdateBody = { name?: string; color?: string | null };

const name = { type: 'string', minLength: 1, maxLength: 64 };
const color = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };
const createBody = {
  type: 'object',
  required: ['name'],
  properties: { name, color },
  additionalProperties: false,
};
const updateBody = {
  type: 'object',
  properties: { name, color: { ...color, nullable: true } },
  additionalProperties: false,
};

export async function categoryRoutes(app: FastifyInstance) {
  app.get('/api/categories', async () => {
    const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
    return { categories };
  });

  app.post<{ Body: CreateBody }>('/api/categories', { schema: { body: createBody } }, async (req) => {
    const created = await prisma.category.create({ data: req.body });
    return { category: created };
  });

  app.patch<{ Params: IdParams; Body: UpdateBody }>('/api/categories/:id', {
    schema: { params: idParams, body: updateBody },
  }, async (req) => {
    const { id } = req.params;
    const updated = await prisma.category.update({ where: { id }, data: req.body });
    return { category: updated };
  });

  app.delete<{ Params: IdParams }>('/api/categories/:id', { schema: { params: idParams } }, async (req) => {
    await prisma.category.delete({ where: { id: req.params.id } });
    return { ok: true };
  });
}

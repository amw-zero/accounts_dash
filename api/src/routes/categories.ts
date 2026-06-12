import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db/client.js';

const CreateBody = z.object({
  name: z.string().min(1).max(64),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const UpdateBody = z.object({
  name: z.string().min(1).max(64).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});

export async function categoryRoutes(app: FastifyInstance) {
  app.get('/api/categories', async () => {
    const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
    return { categories };
  });

  app.post('/api/categories', async (req, reply) => {
    const parsed = CreateBody.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: 'Invalid body', issues: parsed.error.issues };
    }
    const created = await prisma.category.create({ data: parsed.data });
    return { category: created };
  });

  app.patch('/api/categories/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const parsed = UpdateBody.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400);
      return { error: 'Invalid body', issues: parsed.error.issues };
    }
    const updated = await prisma.category.update({ where: { id }, data: parsed.data });
    return { category: updated };
  });

  app.delete('/api/categories/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    await prisma.category.delete({ where: { id } });
    return { ok: true };
  });
}

import type { FastifyInstance } from 'fastify';
import { plaid, PLAID_PRODUCTS, PLAID_COUNTRY_CODES } from '../plaid/client.js';

export async function linkTokenRoutes(app: FastifyInstance) {
  app.post('/api/link-token', async () => {
    const res = await plaid.linkTokenCreate({
      user: { client_user_id: 'local-user' },
      client_name: 'Plaid Dashboard',
      products: PLAID_PRODUCTS,
      country_codes: PLAID_COUNTRY_CODES,
      language: 'en',
    });
    return { linkToken: res.data.link_token };
  });
}

import { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode } from 'plaid';

function getEnv(): keyof typeof PlaidEnvironments {
  const v = (process.env.PLAID_ENV ?? 'sandbox').toLowerCase();
  if (v === 'sandbox' || v === 'development' || v === 'production') return v;
  throw new Error(`Unknown PLAID_ENV: ${v}`);
}

const config = new Configuration({
  basePath: PlaidEnvironments[getEnv()],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
});

export const plaid = new PlaidApi(config);

export const PLAID_PRODUCTS: Products[] = (process.env.PLAID_PRODUCTS ?? 'transactions')
  .split(',')
  .map((s) => s.trim() as Products);

export const PLAID_COUNTRY_CODES: CountryCode[] = (process.env.PLAID_COUNTRY_CODES ?? 'US')
  .split(',')
  .map((s) => s.trim() as CountryCode);

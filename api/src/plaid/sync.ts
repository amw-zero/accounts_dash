import { prisma } from '../db/client.js';
import { plaid } from './client.js';
import { decrypt } from '../crypto.js';

/**
 * Pull balances for an Item and upsert into the DB. Plaid's /accounts/balance/get
 * makes a live call to the institution, so don't hammer it.
 */
export async function refreshAccounts(itemId: string): Promise<void> {
  const item = await prisma.item.findUniqueOrThrow({ where: { id: itemId } });
  const accessToken = decrypt(item.accessTokenEnc);

  const res = await plaid.accountsBalanceGet({ access_token: accessToken });

  for (const a of res.data.accounts) {
    await prisma.account.upsert({
      where: { plaidAccountId: a.account_id },
      create: {
        plaidAccountId: a.account_id,
        itemId: item.id,
        name: a.name,
        officialName: a.official_name ?? null,
        mask: a.mask ?? null,
        type: a.type,
        subtype: a.subtype ?? null,
        currentBalance: a.balances.current ?? null,
        availableBalance: a.balances.available ?? null,
        isoCurrencyCode: a.balances.iso_currency_code ?? null,
      },
      update: {
        name: a.name,
        officialName: a.official_name ?? null,
        mask: a.mask ?? null,
        type: a.type,
        subtype: a.subtype ?? null,
        currentBalance: a.balances.current ?? null,
        availableBalance: a.balances.available ?? null,
        isoCurrencyCode: a.balances.iso_currency_code ?? null,
      },
    });
  }
}

/**
 * Incremental transaction sync via /transactions/sync. Stores a per-Item cursor
 * so each call only returns added/modified/removed since the last call.
 */
export async function syncTransactions(itemId: string): Promise<{
  added: number;
  modified: number;
  removed: number;
}> {
  const item = await prisma.item.findUniqueOrThrow({ where: { id: itemId } });
  const accessToken = decrypt(item.accessTokenEnc);

  let cursor = item.cursor ?? undefined;
  let added = 0;
  let modified = 0;
  let removed = 0;
  let hasMore = true;

  while (hasMore) {
    const res = await plaid.transactionsSync({
      access_token: accessToken,
      cursor,
      count: 500,
    });

    const accountIdByPlaidId = new Map<string, string>();
    const allPlaidAccountIds = new Set<string>([
      ...res.data.added.map((t) => t.account_id),
      ...res.data.modified.map((t) => t.account_id),
    ]);
    if (allPlaidAccountIds.size > 0) {
      const accounts = await prisma.account.findMany({
        where: { plaidAccountId: { in: [...allPlaidAccountIds] } },
        select: { id: true, plaidAccountId: true },
      });
      for (const a of accounts) accountIdByPlaidId.set(a.plaidAccountId, a.id);
    }

    for (const t of res.data.added) {
      const accountId = accountIdByPlaidId.get(t.account_id);
      if (!accountId) continue;
      await prisma.transaction.upsert({
        where: { plaidTransactionId: t.transaction_id },
        create: {
          plaidTransactionId: t.transaction_id,
          accountId,
          amount: t.amount,
          isoCurrencyCode: t.iso_currency_code ?? null,
          date: new Date(t.date),
          authorizedDate: t.authorized_date ? new Date(t.authorized_date) : null,
          name: t.name,
          merchantName: t.merchant_name ?? null,
          pending: t.pending,
          plaidCategory: t.personal_finance_category?.primary ?? null,
          plaidDetailCategory: t.personal_finance_category?.detailed ?? null,
        },
        update: {},
      });
      added++;
    }

    for (const t of res.data.modified) {
      const accountId = accountIdByPlaidId.get(t.account_id);
      if (!accountId) continue;
      await prisma.transaction.update({
        where: { plaidTransactionId: t.transaction_id },
        data: {
          amount: t.amount,
          isoCurrencyCode: t.iso_currency_code ?? null,
          date: new Date(t.date),
          authorizedDate: t.authorized_date ? new Date(t.authorized_date) : null,
          name: t.name,
          merchantName: t.merchant_name ?? null,
          pending: t.pending,
          plaidCategory: t.personal_finance_category?.primary ?? null,
          plaidDetailCategory: t.personal_finance_category?.detailed ?? null,
        },
      });
      modified++;
    }

    if (res.data.removed.length > 0) {
      await prisma.transaction.deleteMany({
        where: {
          plaidTransactionId: { in: res.data.removed.map((r) => r.transaction_id ?? '') },
        },
      });
      removed += res.data.removed.length;
    }

    cursor = res.data.next_cursor;
    hasMore = res.data.has_more;
  }

  await prisma.item.update({ where: { id: itemId }, data: { cursor } });
  return { added, modified, removed };
}

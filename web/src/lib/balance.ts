import type { Account } from '../api/hooks';

export function isLiability(account: Account): boolean {
  return account.type === 'credit' || account.type === 'loan';
}

/**
 * The balance used for an account's headline figure and for totals: Plaid's
 * `current` balance, i.e. what the account holds or owes.
 *
 * `available` is deliberately not used here. It answers "what can I spend right
 * now", so it excludes deposits under a funds-availability hold (real money),
 * and for investment accounts it is withdrawable cash (often 0), not the value.
 */
export function effectiveBalance(account: Account): number | null {
  return account.currentBalance;
}

/**
 * Available balance to show as secondary info on depository accounts, or null
 * when it's missing or equal to the current balance.
 */
export function availableIfDifferent(account: Account): number | null {
  if (account.type !== 'depository') return null;
  const { availableBalance, currentBalance } = account;
  if (availableBalance === null || availableBalance === currentBalance) return null;
  return availableBalance;
}

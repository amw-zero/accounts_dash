import type { Account } from '../api/hooks';

function formatMoney(amount: number | null, currency: string | null): string {
  if (amount === null) return '—';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency ?? 'USD' }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

export function BalanceCard({ account }: { account: Account }) {
  const isLiability = account.type === 'credit' || account.type === 'loan';
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs uppercase tracking-wide text-slate-500">{account.institutionName ?? '—'}</div>
      <div className="mt-1 flex items-baseline justify-between">
        <div>
          <div className="font-medium text-slate-900">{account.name}</div>
          <div className="text-xs text-slate-500">
            {account.subtype ?? account.type}
            {account.mask ? ` · ••${account.mask}` : ''}
          </div>
        </div>
        <div className={`text-xl font-semibold ${isLiability ? 'text-rose-600' : 'text-slate-900'}`}>
          {formatMoney(
            isLiability ? account.currentBalance : (account.availableBalance ?? account.currentBalance),
            account.isoCurrencyCode,
          )}
        </div>
      </div>
    </div>
  );
}

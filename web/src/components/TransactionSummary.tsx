import { useTransactionSummary } from '../api/hooks';
import type { TransactionFilters } from '../api/hooks';

function fmt(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export function TransactionSummary({ filters }: { filters: TransactionFilters }) {
  const { data, isLoading } = useTransactionSummary(filters);

  if (isLoading) return <div className="h-28 animate-pulse rounded-lg bg-slate-100" />;
  if (!data || data.categoryBreakdown.length === 0) return null;

  const { totalSpent, categoryBreakdown } = data;
  const txnCount = categoryBreakdown.reduce((s, c) => s + c.count, 0);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-baseline gap-2">
        <span className="text-2xl font-semibold text-slate-900">{fmt(totalSpent)}</span>
        <span className="text-sm text-slate-500">spent · {txnCount} transactions</span>
      </div>
      <div className="space-y-2">
        {categoryBreakdown.map(({ category, amount, count }) => {
          const pct = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
          return (
            <div key={category ?? '__null__'} className="flex items-center gap-3 text-sm">
              <div className="w-44 shrink-0 truncate text-slate-700">{category ?? 'Uncategorized'}</div>
              <div className="flex-1 overflow-hidden rounded-full bg-slate-100 h-2">
                <div className="h-2 rounded-full bg-blue-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="w-9 shrink-0 text-right text-xs text-slate-400">{pct.toFixed(0)}%</div>
              <div className="w-24 shrink-0 text-right font-mono text-slate-900">{fmt(amount)}</div>
              <div className="w-16 shrink-0 text-right text-xs text-slate-400">{count} txn{count !== 1 ? 's' : ''}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

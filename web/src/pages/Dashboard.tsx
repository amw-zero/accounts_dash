import { useAccounts, useRefreshAll } from '../api/hooks';
import { BalanceCard } from '../components/BalanceCard';
import { AddAccountButton } from '../components/AddAccountButton';
import { effectiveBalance, isLiability } from '../lib/balance';

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

export function Dashboard() {
  const { data, isLoading } = useAccounts();
  const refresh = useRefreshAll();

  const accounts = data?.accounts ?? [];
  const currency = accounts[0]?.isoCurrencyCode ?? 'USD';

  let assets = 0;
  let liabilities = 0;
  for (const a of accounts) {
    const balance = effectiveBalance(a);
    if (balance === null) continue;
    if (isLiability(a)) liabilities += balance;
    else assets += balance;
  }
  const net = assets - liabilities;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <div className="flex gap-2">
          <button
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {refresh.isPending ? 'Refreshing…' : 'Refresh'}
          </button>
          <AddAccountButton />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SummaryStat label="Assets" value={formatMoney(assets, currency)} tone="positive" />
        <SummaryStat label="Liabilities" value={formatMoney(liabilities, currency)} tone="negative" />
        <SummaryStat label="Net Worth" value={formatMoney(net, currency)} tone={net >= 0 ? 'positive' : 'negative'} />
      </div>

      {isLoading ? (
        <div className="text-slate-500">Loading accounts…</div>
      ) : accounts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
          No accounts yet. Click <strong>+ Add Account</strong> to connect one with Plaid.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <BalanceCard key={a.id} account={a} />
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'positive' | 'negative';
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone === 'positive' ? 'text-slate-900' : 'text-rose-600'}`}>
        {value}
      </div>
    </div>
  );
}

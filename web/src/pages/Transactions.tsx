import { useMemo, useState } from 'react';
import {
  useAccounts,
  useCategories,
  useCreateCategory,
  useTransactions,
  type TransactionFilters,
} from '../api/hooks';
import { TransactionTable } from '../components/TransactionTable';
import { TransactionSummary } from '../components/TransactionSummary';

export function Transactions() {
  const [filters, setFilters] = useState<TransactionFilters>({ limit: 100, offset: 0 });
  const accounts = useAccounts();
  const categories = useCategories();
  const txns = useTransactions(filters);
  const createCategory = useCreateCategory();

  const plaidCategoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of txns.data?.transactions ?? []) {
      if (t.plaidCategory) set.add(t.plaidCategory);
    }
    return [...set].sort();
  }, [txns.data]);

  const onAddCategory = async () => {
    const name = window.prompt('New category name:');
    if (!name) return;
    await createCategory.mutateAsync({ name });
  };

  const setField = <K extends keyof TransactionFilters>(k: K, v: TransactionFilters[K]) =>
    setFilters((f) => ({ ...f, [k]: v === '' ? undefined : v, offset: 0 }));

  const total = txns.data?.total ?? 0;
  const limit = filters.limit ?? 100;
  const offset = filters.offset ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <button
          onClick={onAddCategory}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
        >
          + Add Category
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3 lg:grid-cols-6">
        <Field label="Search">
          <input
            type="text"
            placeholder="Merchant or description"
            value={filters.search ?? ''}
            onChange={(e) => setField('search', e.target.value)}
            className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
          />
        </Field>
        <Field label="From">
          <input
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => setField('startDate', e.target.value)}
            className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => setField('endDate', e.target.value)}
            className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
          />
        </Field>
        <Field label="Account">
          <select
            value={filters.accountId ?? ''}
            onChange={(e) => setField('accountId', e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm"
          >
            <option value="">All</option>
            {accounts.data?.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.institutionName ? `${a.institutionName} · ` : ''}
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Category">
          <select
            value={filters.categoryId ?? ''}
            onChange={(e) => setField('categoryId', e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm"
          >
            <option value="">All</option>
            {categories.data?.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Plaid Category">
          <select
            value={filters.plaidCategory ?? ''}
            onChange={(e) => setField('plaidCategory', e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm"
          >
            <option value="">All</option>
            {plaidCategoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <TransactionSummary filters={filters} />

      {txns.isLoading ? (
        <div className="text-slate-500">Loading transactions…</div>
      ) : (
        <>
          <TransactionTable
            transactions={txns.data?.transactions ?? []}
            categories={categories.data?.categories ?? []}
          />
          <div className="flex items-center justify-between text-sm text-slate-600">
            <div>
              Showing {Math.min(total, offset + 1)}–{Math.min(total, offset + limit)} of {total}
            </div>
            <div className="flex gap-2">
              <button
                disabled={offset === 0}
                onClick={() => setFilters((f) => ({ ...f, offset: Math.max(0, (f.offset ?? 0) - limit) }))}
                className="rounded border border-slate-300 bg-white px-3 py-1 disabled:opacity-50"
              >
                Prev
              </button>
              <button
                disabled={offset + limit >= total}
                onClick={() => setFilters((f) => ({ ...f, offset: (f.offset ?? 0) + limit }))}
                className="rounded border border-slate-300 bg-white px-3 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

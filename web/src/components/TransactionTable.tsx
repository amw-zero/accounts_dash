import { useMemo } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import type { Category, Transaction } from '../api/hooks';
import { useUpdateTransaction } from '../api/hooks';

function formatMoney(amount: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency ?? 'USD' }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString();
}

const columnHelper = createColumnHelper<Transaction>();

export function TransactionTable({
  transactions,
  categories,
}: {
  transactions: Transaction[];
  categories: Category[];
}) {
  const updateTx = useUpdateTransaction();

  const columns = useMemo(
    () => [
      columnHelper.accessor('date', {
        header: 'Date',
        cell: (info) => <span className="text-slate-600">{formatDate(info.getValue())}</span>,
      }),
      columnHelper.accessor('name', {
        header: 'Description',
        cell: (info) => (
          <div>
            <div className="font-medium text-slate-900">{info.row.original.merchantName ?? info.getValue()}</div>
            {info.row.original.pending && (
              <span className="text-xs text-amber-600">Pending</span>
            )}
          </div>
        ),
      }),
      columnHelper.accessor((row) => row.account.name, {
        id: 'account',
        header: 'Account',
        cell: (info) => (
          <span className="text-slate-600 text-sm">
            {info.row.original.account.institutionName ?? '—'} · {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('plaidCategory', {
        header: 'Plaid Category',
        cell: (info) => <span className="text-slate-500 text-sm">{info.getValue() ?? '—'}</span>,
      }),
      columnHelper.accessor((row) => row.customCategory?.id ?? '', {
        id: 'customCategory',
        header: 'Category',
        cell: (info) => {
          const tx = info.row.original;
          return (
            <select
              value={tx.customCategory?.id ?? ''}
              onChange={(e) =>
                updateTx.mutate({ id: tx.id, customCategoryId: e.target.value || null })
              }
              className="rounded border border-slate-300 bg-white px-2 py-1 text-sm"
            >
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          );
        },
      }),
      columnHelper.accessor('amount', {
        header: () => <div className="text-right">Amount</div>,
        cell: (info) => {
          const amt = info.getValue();
          const positive = amt > 0; // Plaid: positive = outflow
          return (
            <div className={`text-right font-mono ${positive ? 'text-slate-900' : 'text-emerald-600'}`}>
              {positive ? '-' : '+'}
              {formatMoney(Math.abs(amt), info.row.original.isoCurrencyCode)}
            </div>
          );
        },
      }),
    ],
    [categories, updateTx],
  );

  const table = useReactTable({
    data: transactions,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => (
                <th
                  key={h.id}
                  className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500"
                >
                  {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-slate-100">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50">
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-2 text-sm">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
          {transactions.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-500">
                No transactions found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

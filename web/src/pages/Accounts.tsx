import { useDeleteItem, useItems } from '../api/hooks';
import { AddAccountButton } from '../components/AddAccountButton';

export function Accounts() {
  const items = useItems();
  const del = useDeleteItem();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Connected Institutions</h1>
        <AddAccountButton />
      </div>

      {items.isLoading ? (
        <div className="text-slate-500">Loading…</div>
      ) : items.data?.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
          No institutions connected yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  Institution
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  Accounts
                </th>
                <th className="px-4 py-2 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  Connected
                </th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.data?.items.map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-2">{it.institutionName ?? it.institutionId ?? it.id}</td>
                  <td className="px-4 py-2 text-slate-600">{it.accountCount}</td>
                  <td className="px-4 py-2 text-slate-600">{new Date(it.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={() => {
                        if (confirm('Disconnect this institution and remove all its data?')) del.mutate(it.id);
                      }}
                      className="text-sm text-rose-600 hover:underline"
                    >
                      Disconnect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

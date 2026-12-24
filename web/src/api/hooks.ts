import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';

export interface Account {
  id: string;
  name: string;
  officialName: string | null;
  mask: string | null;
  type: string;
  subtype: string | null;
  currentBalance: number | null;
  availableBalance: number | null;
  isoCurrencyCode: string | null;
  institutionName: string | null;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  date: string;
  name: string;
  merchantName: string | null;
  amount: number;
  isoCurrencyCode: string | null;
  pending: boolean;
  plaidCategory: string | null;
  plaidDetailCategory: string | null;
  customCategory: { id: string; name: string; color: string | null } | null;
  notes: string | null;
  account: {
    id: string;
    name: string;
    mask: string | null;
    institutionName: string | null;
  };
}

export interface Category {
  id: string;
  name: string;
  color: string | null;
}

export interface Item {
  id: string;
  institutionId: string | null;
  institutionName: string | null;
  createdAt: string;
  accountCount: number;
}

export interface TransactionFilters {
  startDate?: string;
  endDate?: string;
  accountId?: string;
  categoryId?: string;
  plaidCategory?: string;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
  limit?: number;
  offset?: number;
}

export function useAccounts() {
  return useQuery({
    queryKey: ['accounts'],
    queryFn: () => api.get<{ accounts: Account[] }>('/api/accounts'),
  });
}

export function useItems() {
  return useQuery({
    queryKey: ['items'],
    queryFn: () => api.get<{ items: Item[] }>('/api/items'),
  });
}

export function useTransactions(filters: TransactionFilters) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  }
  return useQuery({
    queryKey: ['transactions', filters],
    queryFn: () =>
      api.get<{ transactions: Transaction[]; total: number; limit: number; offset: number }>(
        `/api/transactions?${qs.toString()}`,
      ),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<{ categories: Category[] }>('/api/categories'),
  });
}

export interface TransactionSummary {
  totalSpent: number;
  categoryBreakdown: Array<{ category: string | null; amount: number; count: number }>;
}

export function useTransactionSummary(filters: TransactionFilters) {
  const { limit: _l, offset: _o, ...rest } = filters;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(rest)) {
    if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
  }
  return useQuery({
    queryKey: ['transactions-summary', filters],
    queryFn: () => api.get<TransactionSummary>(`/api/transactions/summary?${qs.toString()}`),
  });
}

export function useLinkToken() {
  return useMutation({
    mutationFn: () => api.post<{ linkToken: string }>('/api/link-token'),
  });
}

export function useExchangePublicToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { publicToken: string; institutionId?: string; institutionName?: string }) =>
      api.post<{ itemId: string }>('/api/exchange', vars),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['transactions-summary'] });
    },
  });
}

export function useRefreshAll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ ok: boolean; added: number; modified: number; removed: number }>('/api/refresh-all'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['transactions-summary'] });
    },
  });
}

export function useDeleteItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ ok: boolean }>(`/api/items/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['transactions-summary'] });
    },
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { name: string; color?: string }) =>
      api.post<{ category: Category }>('/api/categories', vars),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; customCategoryId?: string | null; notes?: string | null }) => {
      const { id, ...rest } = vars;
      return api.patch<{ id: string }>(`/api/transactions/${id}`, rest);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['transactions-summary'] });
    },
  });
}

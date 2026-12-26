const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');

async function request<T>(
  path: string,
  init?: RequestInit & { jsonBody?: unknown },
): Promise<T> {
  const { jsonBody, ...rest } = init ?? {};
  const hasBody = jsonBody !== undefined;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    body: hasBody ? JSON.stringify(jsonBody) : undefined,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(rest.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', jsonBody: body }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', jsonBody: body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

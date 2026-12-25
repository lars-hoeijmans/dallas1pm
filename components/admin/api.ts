export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** One call to the admin API. Errors carry a sentence that can be shown as it is. */
export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin/${path}`, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Something went wrong. Please try again.');
  return data as T;
}

export const say = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

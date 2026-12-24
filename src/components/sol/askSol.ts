import type { TryReply, TryRequest } from '../../sol/shared/try';

/** One question to the real Sol. Nothing is stored, and no earlier messages are sent along. */
export async function askSol(request: TryRequest, signal: AbortSignal): Promise<TryReply> {
  const response = await fetch('/api/try-sol', {
    method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request), signal,
  });
  if (!response.ok) throw new Error(response.status === 429 ? 'limited' : 'unavailable');
  return await response.json() as TryReply;
}

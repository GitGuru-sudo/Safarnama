import { supabase } from '@/lib/supabase';
export async function withRetry<T>(operation: () => PromiseLike<T>, options: { idempotent?: boolean; timeoutMs?: number } = {}): Promise<T> {
  const attempts = options.idempotent === false ? 1 : 2;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await Promise.race([Promise.resolve(operation()), new Promise<T>((_, reject) => setTimeout(() => reject(new Error('network timeout')), options.timeoutMs ?? 10000))]);
    } catch (error) {
      lastError = error;
      const text = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (text.includes('jwt') || text.includes('401') || text.includes('expired')) {
        const refreshed = await supabase.auth.refreshSession();
        if (!refreshed.data.session) await supabase.auth.signOut();
      }
      if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('request failed');
}

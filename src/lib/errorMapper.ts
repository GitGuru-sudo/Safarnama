export function friendlyError(error: unknown): string {
  const text = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  if (text.includes('network') || text.includes('fetch') || text.includes('offline')) return 'No internet connection. Your saved data is still available.';
  if (text.includes('not enough') || text.includes('coin')) return 'Not enough coins for this unlock.';
  if (text.includes('already') || text.includes('duplicate')) return 'This is already done.';
  if (text.includes('jwt') || text.includes('session') || text.includes('401')) return 'Session expired. Please sign in again.';
  if (text.includes('seat') || text.includes('full')) return 'This meetup is full.';
  return 'Something went wrong, try again.';
}

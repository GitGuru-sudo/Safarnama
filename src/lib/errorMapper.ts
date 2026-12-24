export function friendlyError(error: unknown): string {
  const text = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  if (text.includes('network') || text.includes('fetch') || text.includes('offline')) return 'No internet connection. Your saved data is still available.';
  if (text.includes('not enough') || text.includes('coin')) return 'Not enough coins for this unlock.';
  if (text.includes('invalid login credentials') || text.includes('invalid_credentials') || text.includes('invalid grant')) return 'Incorrect email or password.';
  if (text.includes('email not confirmed')) return 'Confirm your email address first, then sign in.';
  if (text.includes('already registered') || text.includes('already been registered') || text.includes('user already exists')) return 'An account with this email already exists. Sign in instead.';
  if (text.includes('password should be at least') || text.includes('password is too short')) return 'Password must be at least 6 characters.';
  if (text.includes('rate limit') || text.includes('too many')) return 'Too many attempts. Please wait a moment and try again.';
  if (text.includes('already') || text.includes('duplicate')) return 'This is already done.';
  if (text.includes('jwt') || text.includes('session') || text.includes('401')) return 'Session expired. Please sign in again.';
  if (text.includes('seat') || text.includes('full')) return 'This meetup is full.';
  return 'Something went wrong, try again.';
}

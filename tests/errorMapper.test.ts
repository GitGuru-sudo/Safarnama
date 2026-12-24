import { friendlyError } from '../src/lib/errorMapper.ts';

const cases: Array<{ name: string; input: Error; expected: string }> = [
  { name: 'maps connectivity errors to a safe offline message', input: new Error('network timeout'), expected: 'No internet connection. Your saved data is still available.' },
  { name: 'maps authorization errors without exposing server details', input: new Error('JWT expired'), expected: 'Session expired. Please sign in again.' },
  { name: 'maps invalid login credentials to a friendly message', input: new Error('Invalid login credentials'), expected: 'Incorrect email or password.' },
  { name: 'maps unconfirmed email errors', input: new Error('Email not confirmed'), expected: 'Confirm your email address first, then sign in.' },
  { name: 'maps duplicate signup errors', input: new Error('User already registered'), expected: 'An account with this email already exists. Sign in instead.' },
  { name: 'uses a generic message for unknown server errors', input: new Error('internal database details'), expected: 'Something went wrong, try again.' },
];

for (const test of cases) {
  if (friendlyError(test.input) !== test.expected) throw new Error(`Failed: ${test.name}`);
}
console.log(`Passed ${cases.length} friendly-error checks.`);

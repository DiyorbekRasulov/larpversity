import { validateCredentials } from '@/lib/validate';

test('rejects a bad email', () => {
  expect(validateCredentials('not-an-email', 'password123')).toBe('Enter a valid email address.');
});

test('rejects a short password', () => {
  expect(validateCredentials('me@example.com', 'short')).toBe(
    'Password must be at least 8 characters.',
  );
});

test('accepts valid credentials', () => {
  expect(validateCredentials(' me@example.com ', 'password123')).toBeNull();
});

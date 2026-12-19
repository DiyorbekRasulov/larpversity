import { render, screen } from '@testing-library/react-native';

import Home from '@/app/index';

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signOut: jest.fn() } },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: { user: { email: 'me@example.com' } }, loading: false }),
}));

test('shows the app name and the signed-in user', async () => {
  await render(<Home />);
  expect(screen.getByText('Larpversity')).toBeTruthy();
  expect(screen.getByText('Signed in as me@example.com')).toBeTruthy();
});

import { render, screen } from '@testing-library/react-native';

import Home from '@/app/index';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { signOut: jest.fn() },
    from: () => ({
      select: () => ({
        order: () =>
          Promise.resolve({
            data: [
              { id: 'algorithms', name: 'Algorithms', description: 'Sorting and searching', sort_order: 1 },
            ],
            error: null,
          }),
      }),
    }),
  },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: { user: { email: 'me@example.com' } }, loading: false }),
}));

test('lists tracks and shows the signed-in user', async () => {
  await render(<Home />);
  expect(await screen.findByText('Algorithms')).toBeTruthy();
  expect(screen.getByText('Signed in as me@example.com')).toBeTruthy();
});

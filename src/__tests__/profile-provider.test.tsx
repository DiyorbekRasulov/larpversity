import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ProfileProvider, useProfile } from '@/lib/profile';

const mockSingle = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));

jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ single: () => mockSingle() }) }) }) },
}));

let latest: ReturnType<typeof useProfile>;

function Probe() {
  latest = useProfile();
  return <Text>{latest.profile?.display_name ?? 'none'}</Text>;
}

test('a failed refresh keeps the last good profile', async () => {
  mockSingle.mockResolvedValueOnce({ data: { display_name: 'Ada', onboarded_at: 'x' }, error: null });
  await render(
    <ProfileProvider>
      <Probe />
    </ProfileProvider>,
  );
  expect(await screen.findByText('Ada')).toBeTruthy();

  mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'Network down' } });
  await act(() => latest.refresh());
  expect(screen.getByText('Ada')).toBeTruthy();
  expect(latest.error).toBe('Network down');
});

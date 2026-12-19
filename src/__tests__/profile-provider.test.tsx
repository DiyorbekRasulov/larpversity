import { act, renderHook, waitFor } from '@testing-library/react-native';

import { ProfileProvider, useProfile } from '@/lib/profile';

const mockSingle = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}));

jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ single: () => mockSingle() }) }) }) },
}));

test('a failed refresh keeps the last good profile', async () => {
  mockSingle.mockResolvedValueOnce({ data: { display_name: 'Ada', onboarded_at: 'x' }, error: null });
  const { result } = await renderHook(() => useProfile(), { wrapper: ProfileProvider });
  await waitFor(() => expect(result.current.profile?.display_name).toBe('Ada'));

  mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'Network down' } });
  await act(() => result.current.refresh());
  expect(result.current.profile?.display_name).toBe('Ada');
  expect(result.current.error).toBe('Network down');
});

import type { User } from '@supabase/supabase-js';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import SaveProgress from '@/app/save-progress';
import { canSaveProgress, linkEmail, upgradeStep } from '@/lib/upgrade';

const mockUpdateUser = jest.fn();
const mockGetUser = jest.fn();
const mockResend = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      getUser: () => mockGetUser(),
      resend: (...args: unknown[]) => mockResend(...args),
      refreshSession: () => Promise.resolve({ data: {}, error: null }),
    },
  },
}));

let mockUser: Partial<User> | null = null;
jest.mock('@/lib/auth', () => ({ useAuth: () => ({ session: mockUser ? { user: mockUser } : null }) }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn(), back: jest.fn(), canGoBack: () => false } }));

const guest = { id: 'u1', is_anonymous: true, user_metadata: {} } as unknown as User;
const pending = { ...guest, new_email: 'me@example.com', user_metadata: { upgrading: true } } as unknown as User;
const confirmed = { id: 'u1', is_anonymous: false, email: 'me@example.com', user_metadata: { upgrading: true } } as unknown as User;
const finished = { ...confirmed, user_metadata: { upgrading: false } } as unknown as User;

beforeEach(() => {
  mockUpdateUser.mockReset();
  mockGetUser.mockReset();
  mockResend.mockReset();
  mockGetUser.mockResolvedValue({ data: { user: mockUser }, error: null });
});

test('works out the step from the user', () => {
  expect(upgradeStep(guest)).toBe('email');
  expect(upgradeStep(pending)).toBe('confirm');
  expect(upgradeStep(confirmed)).toBe('password');
  expect(upgradeStep(finished)).toBe('done');
});

test('offers saving to guests and anyone partway through, not to finished accounts', () => {
  expect(canSaveProgress(guest)).toBe(true);
  expect(canSaveProgress(confirmed)).toBe(true);
  expect(canSaveProgress(finished)).toBe(false);
  expect(canSaveProgress(null)).toBe(false);
});

test('explains when the email already has an account', async () => {
  mockUpdateUser.mockResolvedValue({ data: { user: null }, error: { message: 'exists', code: 'email_exists' } });
  await expect(linkEmail('taken@example.com')).rejects.toThrow(/already has an account/);
});

test('walks a guest through email, confirmation and password', async () => {
  mockUser = guest;
  const view = await render(<SaveProgress />);
  expect(screen.getByText('Step 1 of 3')).toBeTruthy();

  mockUpdateUser.mockResolvedValueOnce({ data: { user: pending }, error: null });
  await fireEvent.changeText(screen.getByLabelText('Email'), ' me@example.com ');
  await fireEvent.press(screen.getByText('Send confirmation link'));
  expect(mockUpdateUser).toHaveBeenCalledWith(
    { email: 'me@example.com', data: { upgrading: true } },
    expect.anything(),
  );
  expect(await screen.findByText('Step 2 of 3')).toBeTruthy();

  // Not clicked yet: stays put and says so.
  mockGetUser.mockResolvedValueOnce({ data: { user: pending }, error: null });
  await fireEvent.press(screen.getByText("I've confirmed my email"));
  expect(await screen.findByText(/Not confirmed yet/)).toBeTruthy();

  // Link clicked: the session now shows a confirmed email.
  mockUser = confirmed;
  await view.rerender(<SaveProgress />);
  expect(await screen.findByText('Step 3 of 3')).toBeTruthy();

  await fireEvent.changeText(screen.getByLabelText('New password'), 'short');
  await fireEvent.press(screen.getByText('Save my account'));
  expect(screen.getByText('Password must be at least 8 characters.')).toBeTruthy();

  mockUpdateUser.mockResolvedValueOnce({ data: { user: finished }, error: null });
  await fireEvent.changeText(screen.getByLabelText('New password'), 'correct horse battery');
  await fireEvent.press(screen.getByText('Save my account'));
  expect(mockUpdateUser).toHaveBeenLastCalledWith({ password: 'correct horse battery', data: { upgrading: false } });
  expect(await screen.findByText("🎉 You're all set")).toBeTruthy();
});

test('sends the email once even if Enter and the button both fire', async () => {
  mockUser = guest;
  let finish: (value: unknown) => void = () => {};
  mockUpdateUser.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  await render(<SaveProgress />);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'me@example.com');
  await fireEvent(screen.getByLabelText('Email'), 'submitEditing');
  await fireEvent(screen.getByLabelText('Email'), 'submitEditing');
  finish({ data: { user: pending }, error: null });
  expect(mockUpdateUser).toHaveBeenCalledTimes(1);
});

test('resends the same confirmation email, at most once a minute', async () => {
  jest.useFakeTimers();
  mockUser = pending;
  mockResend.mockResolvedValue({ data: {}, error: null });
  await render(<SaveProgress />);
  await fireEvent.press(screen.getByText('Resend the link'));
  await fireEvent.press(screen.getByText('Resend the link'));
  expect(mockResend).toHaveBeenCalledTimes(1);
  expect(mockResend).toHaveBeenCalledWith(expect.objectContaining({ type: 'email_change', email: 'me@example.com' }));
  expect(mockUpdateUser).not.toHaveBeenCalled();
  expect(await screen.findByText(/Sent again/)).toBeTruthy();
  await act(() => jest.advanceTimersByTime(60_000));
  await fireEvent.press(screen.getByText('Resend the link'));
  expect(mockResend).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});

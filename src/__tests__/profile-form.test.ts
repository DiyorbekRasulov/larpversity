import { NAME_MAX, validateDisplayName } from '@/components/profile-form';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('validateDisplayName', () => {
  it('trims and accepts normal names', () => {
    expect(validateDisplayName('  Ada  ')).toBe('Ada');
  });

  it('rejects empty or whitespace-only names', () => {
    expect(validateDisplayName('')).toBeNull();
    expect(validateDisplayName('   ')).toBeNull();
  });

  it('enforces the max length after trimming', () => {
    expect(validateDisplayName('x'.repeat(NAME_MAX))).toBe('x'.repeat(NAME_MAX));
    expect(validateDisplayName('x'.repeat(NAME_MAX + 1))).toBeNull();
    expect(validateDisplayName(` ${'x'.repeat(NAME_MAX)} `)).toBe('x'.repeat(NAME_MAX));
  });
});

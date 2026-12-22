export function validateEmail(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ? null
    : "Enter a valid email address.";
}

export function validatePassword(password: string): string | null {
  return password.length < 8 ? "Password must be at least 8 characters." : null;
}

export function validateCredentials(
  email: string,
  password: string,
): string | null {
  return validateEmail(email) ?? validatePassword(password);
}

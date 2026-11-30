/**
 * Checks whether the input string is a valid email format.
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  // Standard RFC-compliant practical email regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailRegex.test(trimmed);
}

export interface PasswordValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates password criteria (minimum 6 characters).
 */
export function validatePassword(password: string): PasswordValidationResult {
  if (!password || password.trim().length === 0) {
    return {
      isValid: false,
      error: 'Password is required.',
    };
  }
  if (password.length < 6) {
    return {
      isValid: false,
      error: 'Password must be at least 6 characters long.',
    };
  }
  return { isValid: true };
}


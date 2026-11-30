/**
 * Strips non-digits and removes redundant +91 or leading 0 if pasted.
 */
export function extractDigits(value: string): string {
  let cleaned = value.replace(/\D/g, '');
  if (cleaned.startsWith('91') && cleaned.length > 10) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith('0') && cleaned.length > 10) {
    cleaned = cleaned.slice(1);
  }
  return cleaned;
}

/**
 * Strips non-digits, strips country prefix, and limits to at most 10 digits for input fields.
 */
export function cleanPhoneNumber(value: string): string {
  return extractDigits(value).slice(0, 10);
}

/**
 * Formats 10-digit number to 'XXXXX XXXXX'
 */
export function formatPhoneNumber(value: string): string {
  const cleaned = cleanPhoneNumber(value);
  if (cleaned.length <= 5) {
    return cleaned;
  }
  return `${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
}

/**
 * Checks whether the input is a valid 10-digit Indian mobile number.
 * Indian mobile numbers start with 6, 7, 8, or 9 and have exactly 10 digits.
 */
export function isValidIndianMobile(value: string): boolean {
  const digits = extractDigits(value);
  return /^[6-9]\d{9}$/.test(digits);
}

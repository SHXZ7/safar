export function sanitizeCode(value: string, maxLength: number) {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

export function codeSlots(typed: number, minLength: number, maxLength: number) {
  return Math.min(maxLength, Math.max(minLength, typed));
}

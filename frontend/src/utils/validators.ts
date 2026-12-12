export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPassword(password: string, minLength = 8): boolean {
  return password.length >= minLength;
}

export function isRequired(value: string): boolean {
  return value.trim().length > 0;
}

export function isValidPhone(phone: string): boolean {
  return /^[+\d\s()-]{7,20}$/.test(phone.trim());
}

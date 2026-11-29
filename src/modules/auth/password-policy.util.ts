export const WEAK_PASSWORD_ERROR = 'WEAK_PASSWORD';

export interface PasswordRequirement {
  label: string;
  validator: (password: string) => boolean;
}

export interface PasswordBounds {
  minLength?: number;
  maxLength?: number;
}

const HAS_UPPERCASE = /[A-Z]/;
const HAS_LOWERCASE = /[a-z]/;
const HAS_DIGIT = /\d/;
const HAS_SPECIAL = /[^A-Za-z0-9]/;

export function buildPasswordRequirements(
  minLength = 8,
  maxLength = 128,
): PasswordRequirement[] {
  const reqs: PasswordRequirement[] = [
    {
      label: `Minimal ${minLength} karakter`,
      validator: (password) => password.length >= minLength,
    },
    {
      label: 'Minimal satu huruf besar (A–Z)',
      validator: (password) => HAS_UPPERCASE.test(password),
    },
    {
      label: 'Minimal satu huruf kecil (a–z)',
      validator: (password) => HAS_LOWERCASE.test(password),
    },
    {
      label: 'Minimal satu angka (0–9)',
      validator: (password) => HAS_DIGIT.test(password),
    },
    {
      label: 'Minimal satu karakter khusus (mis. ! @ # $)',
      validator: (password) => HAS_SPECIAL.test(password),
    },
  ];

  if (maxLength < 512) {
    reqs.push({
      label: `Maksimal ${maxLength} karakter`,
      validator: (password) => password.length <= maxLength,
    });
  }

  return reqs;
}

export function firstUnmetPasswordRequirement(
  password: string,
  bounds?: PasswordBounds,
): string | null {
  const min = bounds?.minLength ?? 8;
  const max = bounds?.maxLength ?? 128;
  const requirements = buildPasswordRequirements(min, max);
  for (const req of requirements) {
    if (!req.validator(password)) {
      return req.label;
    }
  }
  return null;
}

export function isStrongPassword(
  password: string,
  bounds?: PasswordBounds,
): boolean {
  return firstUnmetPasswordRequirement(password, bounds) === null;
}

export function assertStrongPassword(
  password: string,
  bounds?: PasswordBounds,
): void {
  const message = firstUnmetPasswordRequirement(password, bounds);
  if (message) {
    const err = new Error(message) as Error & { code: string };
    err.code = WEAK_PASSWORD_ERROR;
    throw err;
  }
}
export const PASSWORD_RULES = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "upper", label: "At least 1 uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lower", label: "At least 1 lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "number", label: "At least 1 number", test: (p: string) => /[0-9]/.test(p) },
  {
    id: "special",
    label: "At least 1 special character",
    test: (p: string) => /[^A-Za-z0-9]/.test(p),
  },
] as const;

export function validatePassword(password: string): string | null {
  for (const rule of PASSWORD_RULES) {
    if (!rule.test(password)) return rule.label;
  }
  return null;
}

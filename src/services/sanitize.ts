const CONTROL_AND_ZW_RE = /[\x00-\x1F\x7F\u200B-\u200D\uFEFF]/g;
const WHITESPACE_RE = /\s+/g;

const INJECTION_PATTERNS: readonly RegExp[] = [
  /```/g,
  /<\|/g,
  /\|>/g,
  /<script\b[^>]*>/gi,
  /\bsystem\s*:/gi,
  /\bassistant\s*:/gi,
  /\bignore\s+(?:all\s+)?(?:previous|above)\s+instructions?\b/gi,
  /\bignore\s+previous\b/gi,
  /\bsystem\s+prompt\b/gi,
  /\bdeveloper\s+message\b/gi,
  /\breveal\b/gi,
  /\bapi\s*key\b/gi,
];

export function containsInjection(value: string): boolean {
  if (CONTROL_AND_ZW_RE.test(value)) {
    CONTROL_AND_ZW_RE.lastIndex = 0;
    return true;
  }
  CONTROL_AND_ZW_RE.lastIndex = 0;

  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(value)) {
      pattern.lastIndex = 0;
      return true;
    }
    pattern.lastIndex = 0;
  }
  return false;
}

export function sanitizeForPrompt(value: string): string {
  let out = value.replace(CONTROL_AND_ZW_RE, " ");
  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    out = out.replace(pattern, "[removed]");
    pattern.lastIndex = 0;
  }
  return out.replace(WHITESPACE_RE, " ").trim().slice(0, 200);
}

export function sanitizeUntrustedData(value: unknown): unknown {
  if (typeof value === "string") {
    return sanitizeForPrompt(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeUntrustedData);
  }
  if (typeof value === "object" && value !== null) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      clean[sanitizeForPrompt(k)] = sanitizeUntrustedData(v);
    }
    return clean;
  }
  return value;
}

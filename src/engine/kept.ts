// What a page keeps for the next visit. A browser may refuse to keep anything, and what is there may
// be old or broken: then a game starts with its usual values. A key, once in use, must never change.

/** What was kept under `key`, or an empty object. Check every value before you use it. */
export function kept(key: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch { return {}; }
}
export function keep(key: string, value: object): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Not kept, then. */ }
}

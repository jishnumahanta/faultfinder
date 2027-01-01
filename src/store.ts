/** Small things kept in this browser. Everything still works when storage is blocked. */
const PREFIX = 'faultfinder:';
export function recall<T>(key: string, otherwise: T): T {
  try { return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') ?? otherwise; } catch { return otherwise; }
}
export function remember(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* Private browsing or a full disk: carry on without it. */ }
}

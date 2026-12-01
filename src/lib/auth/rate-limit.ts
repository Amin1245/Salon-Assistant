/** Login throttling: after this many failures for one email within the window, refuse attempts. */
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export function isLoginLocked(recentFailures: number): boolean {
  return recentFailures >= LOGIN_MAX_FAILURES;
}

export function windowStart(now: Date): Date {
  return new Date(now.getTime() - LOGIN_WINDOW_MS);
}

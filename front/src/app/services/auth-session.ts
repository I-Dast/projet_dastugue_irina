export const ADMIN_TOKEN_KEY = 'pollution.admin-token';
export const USER_TOKEN_KEY = 'pollution.user-token';

export function hasStoredSession(): boolean {
  return (
    typeof sessionStorage !== 'undefined' &&
    (sessionStorage.getItem(USER_TOKEN_KEY) !== null ||
      sessionStorage.getItem(ADMIN_TOKEN_KEY) !== null)
  );
}

export function getStoredAccessToken(): string | null {
  if (typeof sessionStorage === 'undefined') {
    return null;
  }

  return (
    sessionStorage.getItem(USER_TOKEN_KEY) ??
    sessionStorage.getItem(ADMIN_TOKEN_KEY)
  );
}

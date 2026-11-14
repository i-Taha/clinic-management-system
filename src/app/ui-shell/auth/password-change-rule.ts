export const ACCOUNT_PATH = '/account';

/** Pure rule behind the forced password change: AUT answers 403 PASSWORD_CHANGE_REQUIRED for every non-/auth API. */
export function IsAccountPath(pathname: string): boolean {
  return pathname === ACCOUNT_PATH || pathname.startsWith(`${ACCOUNT_PATH}/`);
}

export function MustChangePasswordHere(mustChangePassword: boolean | undefined, pathname: string): boolean {
  return mustChangePassword === true && !IsAccountPath(pathname);
}

// Remembers where to go back to after signing in. Google sign-in leaves the site and comes back to
// /login, so the place is kept for this browser tab instead of in the address.
const KEY = 'login-return';

/** Opens the add form of each page (`?add=1`), also used as the place to return to after signing in. */
export const ADD_PATH = { tool: '/?add=1', repo: '/github?add=1', skill: '/ai-skills?add=1' } as const;

export const rememberReturn = (path: string) => {
  try {
    sessionStorage.setItem(KEY, path);
  } catch {
    /* sign-in still works, it just ends on the dashboard */
  }
};

/** Only paths on this site. */
export const readReturn = (): string | null => {
  try {
    const path = sessionStorage.getItem(KEY);
    return path && /^\/(?![/\\])/.test(path) ? path : null;
  } catch {
    return null;
  }
};

export const clearReturn = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
};

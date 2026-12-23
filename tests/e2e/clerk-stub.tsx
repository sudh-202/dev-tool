// Stands in for @clerk/react in the local test setup (tests/e2e/vite.config.mjs swaps it in).
// Pick a person with ?as=a, ?as=b, ?as=admin or ?as=out on any address; the choice is remembered.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

declare const __E2E_USERS__: Record<string, { id: string; name: string; email: string }>;
declare const __E2E_API__: string;

const KEY = 'e2e-user';
const asked = new URLSearchParams(location.search).get('as');
if (asked) {
  localStorage.setItem(KEY, asked);
  const url = new URL(location.href);
  url.searchParams.delete('as');
  history.replaceState(null, '', url);
}

// GitHub answers come from the local data API. The page's security header blocks every other address.
const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  return url.startsWith('https://api.github.com') ? realFetch(url.replace('https://api.github.com', `${__E2E_API__}/__github`)) : realFetch(input, init);
};

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const makeUser = (key: string | null) => {
  const u = key ? __E2E_USERS__[key] : undefined;
  if (!u) return null;
  const email = { emailAddress: u.email, verification: { status: 'verified' } };
  return {
    id: u.id, fullName: u.name, username: null, firstName: u.name.split(' ')[0], imageUrl: '', hasImage: false,
    primaryEmailAddress: email, emailAddresses: [email], publicMetadata: {}, createdAt: new Date(),
  };
};

interface State {
  user: ReturnType<typeof makeUser>;
  signIn: (key: string | null) => void;
}
const Ctx = createContext<State>({ user: null, signIn: () => {} });

const publish = (user: State['user']) => {
  (window as unknown as { Clerk: unknown }).Clerk = {
    loaded: true,
    user,
    session: user ? { getToken: async () => `x.${b64({ sub: user.id })}.x` } : null,
  };
};

export function ClerkProvider({ children }: { children: ReactNode }) {
  const [key, setKey] = useState(() => localStorage.getItem(KEY));
  const value = useMemo<State>(() => {
    const user = makeUser(key);
    publish(user);
    return {
      user,
      signIn: (next) => {
        if (next) localStorage.setItem(KEY, next);
        else localStorage.removeItem(KEY);
        setKey(next);
      },
    };
  }, [key]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => {
  const { user, signIn } = useContext(Ctx);
  return { isLoaded: true, isSignedIn: !!user, userId: user?.id ?? null, signOut: async () => signIn(null) };
};
export const useUser = () => {
  const { user } = useContext(Ctx);
  return { isLoaded: true, isSignedIn: !!user, user };
};
export const useClerk = () => {
  const { user, signIn } = useContext(Ctx);
  return { loaded: true, user, signOut: async () => signIn(null), openUserProfile: () => {} };
};

export function SignIn() {
  const { signIn } = useContext(Ctx);
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <strong>Test sign-in (no real accounts)</strong>
      {Object.keys(__E2E_USERS__).map((k) => (
        <button key={k} type="button" onClick={() => signIn(k)} style={{ padding: 12, border: '1px solid', borderRadius: 12 }}>
          Sign in as {k}
        </button>
      ))}
    </div>
  );
}
export const SignUp = SignIn;

import { useEffect, useRef, useState } from 'react';
import { SignIn, SignUp, useClerk } from '@clerk/react';
import { useLocation, useNavigate } from 'react-router-dom';
import './auth.css';

const TILES = [
  { name: 'shadcn/ui', meta: 'Components', chip: 'sh', color: '#18181b', style: { left: '0%', top: '8%' }, d: 0 },
  { name: 'Figma', meta: 'Design', chip: 'Fg', color: '#a259ff', style: { left: '38%', top: '0%' }, d: 1400 },
  { name: 'Vercel', meta: 'Deploy', chip: 'V', color: '#0a0a0a', style: { left: '12%', top: '52%' }, d: 2800 },
  { name: 'Claude', meta: 'AI', chip: 'Cl', color: '#d97757', style: { left: '52%', top: '46%' }, d: 4200 },
  { name: 'Neon', meta: 'Database', chip: 'N', color: '#12b886', style: { left: '70%', top: '10%' }, d: 5600 },
];

const PROPS_SIGN_IN = [
  'Every tool, one search away',
  'Pinned favourites and usage tracking',
  'Edit everything in a spreadsheet view',
  'A design library Claude can pick from',
];
const PROPS_SIGN_UP = [
  'Free to start, no card needed',
  'Import your bookmarks in seconds',
  'Syncs across web, Mac and phone',
  'Claude finds the right UI library for you',
];

const HEADLINES = {
  signin: [['Welcome', 'light'], ['back,', 'light'], ['builder.', 'accent']],
  signup: [['Build', 'light'], ['your own', 'light'], ['toolbox.', 'accent']],
} as const;

declare global {
  interface Window {
    devtools?: { isApp: boolean; signInWithBrowser: (url: string) => void; openExternal: (url: string) => void };
  }
}
const IN_APP = typeof window !== 'undefined' && !!window.devtools?.isApp;
const NATIVE_REDIRECT = 'devtools://oauth-callback';

const clerkAppearance = {
  variables: {
    colorPrimary: '#00a8e8',
    colorBackground: 'transparent',
    colorText: '#f5f7fb',
    colorTextSecondary: '#a9e2ff',
    colorInputBackground: '#131e33',
    colorInputText: '#ffffff',
    colorTextOnPrimaryBackground: '#04121c',
    colorNeutral: '#ffffff',
    colorDanger: '#ffffff',
    colorSuccess: '#a9e2ff',
    borderRadius: '1rem',
    fontFamily: "'Kantumruy Pro', Inter, system-ui, sans-serif",
  },
  elements: {
    rootBox: 'w-full',
    ...(IN_APP ? { socialButtonsRoot: '!hidden', dividerRow: '!hidden' } : {}),
    cardBox: 'w-full shadow-none !rounded-none !overflow-visible',
    card: 'w-full shadow-none border-0 bg-transparent p-0 !rounded-none',
    header: '!hidden',
    socialButtonsBlockButton: '!rounded-full !h-12 !border !border-[#1b2842] !bg-[#131e33] hover:!bg-[#1b2842] !text-white transition-colors',
    socialButtonsBlockButtonText: '!text-white !font-medium',
    dividerLine: '!bg-[#1b2842]',
    dividerText: '!text-[#a9e2ff]',
    formFieldInput: '!rounded-full !h-12 !border !border-[#1b2842] !bg-[#131e33] !text-white placeholder:!text-white/40 focus:!border-[#00a8e8] focus:!ring-2 focus:!ring-[#00a8e8]/25',
    formButtonPrimary: '!rounded-full !h-12 !bg-[#00a8e8] !text-[#04121c] !font-semibold hover:!bg-[#19b8f5] !shadow-none !normal-case',
    formFieldLabel: '!text-[#a9e2ff] !text-[0.8rem] !font-medium',
    formFieldInputShowPasswordButton: '!text-[#a9e2ff]',
    otpCodeFieldInput: '!rounded-2xl !h-14 !w-12 !border !border-[#1b2842] !bg-[#131e33] !text-white !text-xl focus:!border-[#00a8e8]',
    formResendCodeLink: '!text-[#00a8e8]',
    footerActionText: '!text-[#a9e2ff]',
    footerActionLink: '!text-[#00a8e8] hover:!text-[#19b8f5]',
    footer: '!bg-none !bg-transparent',
    footerAction: '!bg-transparent',
    footerPages: '!bg-transparent',
    identityPreviewText: '!text-white',
    identityPreviewEditButton: '!text-[#00a8e8]',
    formFieldAction: '!text-[#a9e2ff] hover:!text-white',
    alertText: '!text-white',
  },
};

/**
 * Inside the native apps Google refuses embedded web views, so the app opens Google in the system browser
 * session (window.devtools.signInWithBrowser). It returns here through a `devtools-oauth` event carrying
 * Clerk's rotating_token_nonce, and the sign-in finishes in this page's own Clerk client.
 * A new Google user comes back "transferable" and becomes a sign-up. See apps/README.md.
 */
function NativeGoogleButton() {
  const clerk = useClerk();
  const isLoaded = !!clerk.loaded;
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onOAuth = async (e: Event) => {
      const detail = (e as CustomEvent<{ params?: Record<string, string>; cancelled?: boolean }>).detail;
      if (detail?.cancelled) { setBusy(false); return; }
      const nonce = detail?.params?.rotating_token_nonce;
      const signIn = clerk.client?.signIn;
      if (!signIn || !nonce) { setBusy(false); setError('Google sign-in did not finish. Try again.'); return; }
      try {
        const res = await signIn.reload({ rotatingTokenNonce: nonce });
        if (res.status === 'complete' && res.createdSessionId) {
          await clerk.setActive({ session: res.createdSessionId });
          navigate('/');
          return;
        }
        if (res.firstFactorVerification.status === 'transferable' && clerk.client) {
          const su = await clerk.client.signUp.create({ transfer: true });
          if (su.status === 'complete' && su.createdSessionId) {
            await clerk.setActive({ session: su.createdSessionId });
            navigate('/');
            return;
          }
        }
        setError('Google sign-in needs another step. Use email instead.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      } finally {
        setBusy(false);
      }
    };
    window.addEventListener('devtools-oauth', onOAuth);
    return () => window.removeEventListener('devtools-oauth', onOAuth);
  }, [clerk, navigate]);

  const start = async () => {
    const signIn = clerk.client?.signIn;
    if (!isLoaded || !signIn) return;
    setError('');
    setBusy(true);
    try {
      const si = await signIn.create({ strategy: 'oauth_google', redirectUrl: NATIVE_REDIRECT });
      const url = si.firstFactorVerification.externalVerificationRedirectURL;
      if (!url) throw new Error('Google is not enabled for this app.');
      window.devtools?.signInWithBrowser(url.toString());
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Could not start Google sign-in.');
    }
  };

  return (
    <div className="space-y-2">
      <button type="button" className="auth-google" disabled={busy || !isLoaded} onClick={() => void start()}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.4-4.8 7.1l7.6 5.9c4.4-4.1 7-10.1 7-17.5z" />
          <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
        {busy ? 'Waiting for Google…' : 'Continue with Google'}
      </button>
      {error && <p className="text-xs text-white">{error}</p>}
      <div className="flex items-center gap-3 pt-1 text-xs text-[#a9e2ff]"><span className="h-px flex-1 bg-[#1b2842]" />or<span className="h-px flex-1 bg-[#1b2842]" /></div>
    </div>
  );
}

export default function Login() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isSignUp = pathname.startsWith('/login/sign-up');
  const mode = isSignUp ? 'signup' : 'signin';

  const rootRef = useRef<HTMLDivElement>(null);
  const props = isSignUp ? PROPS_SIGN_UP : PROPS_SIGN_IN;
  const [propIndex, setPropIndex] = useState(0);

  useEffect(() => {
    setPropIndex(0);
    const id = window.setInterval(() => setPropIndex((i) => (i + 1) % props.length), 3200);
    return () => window.clearInterval(id);
  }, [props]);

  const goto = (signUp: boolean) => navigate(signUp ? '/login/sign-up' : '/login');

  return (
    <div ref={rootRef} className="auth-page">
      <div className="auth-dots" aria-hidden="true" />

      {/* ── Left: brand stage ── */}
      <section className="auth-stage">
        <div className="auth-scan" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            <path className="corner" d="M6 28V10a4 4 0 0 1 4-4h18M72 6h18a4 4 0 0 1 4 4v18M94 72v18a4 4 0 0 1-4 4H72M28 94H10a4 4 0 0 1-4-4V72" />
            <path className="ring" d="M30 62c0-14 8-26 20-26s20 12 20 26M38 70c-2-6-3-10-3-15a15 15 0 0 1 30 0c0 9 1 14 5 20M50 72c-1-6-1-10-1-16a1 1 0 0 1 2 0c0 8 3 14 7 20M43 76c-3-5-4-12-4-20" />
          </svg>
          <span className="beam" />
        </div>
        <div className="auth-wordmark auth-serif" aria-hidden="true">tools</div>

        <div className="auth-brand">
          <svg viewBox="0 0 42 41" width="30" height="30" aria-hidden="true">
            <path d="M26.461 12.3052C24.8165 11.2064 22.8831 10.6199 20.9053 10.6199V0.619934C24.8609 0.619934 28.7277 1.79291 32.0167 3.99054C35.3056 6.18817 37.8691 9.31174 39.3829 12.9663C40.8966 16.6208 41.2927 20.6421 40.521 24.5217C39.7493 28.4014 37.8444 31.965 35.0474 34.7621C32.2503 37.5591 28.6867 39.4639 24.8071 40.2356C20.9275 41.0073 16.9061 40.6113 13.2516 39.0975C9.59708 37.5838 6.47351 35.0203 4.27588 31.7313C2.07825 28.4423 0.905273 24.5756 0.905273 20.6199H10.9053C10.9053 22.5977 11.4918 24.5311 12.5906 26.1756C13.6894 27.8201 15.2512 29.1018 17.0784 29.8587C18.9057 30.6156 20.9164 30.8136 22.8562 30.4278C24.796 30.0419 26.5778 29.0895 27.9763 27.691C29.3749 26.2925 30.3273 24.5106 30.7131 22.5708C31.099 20.631 30.9009 18.6204 30.1441 16.7931C29.3872 14.9658 28.1055 13.404 26.461 12.3052Z" fill="currentColor" fillRule="evenodd" />
            <path d="M10.9053 0.619965C10.9053 1.93318 10.6466 3.23354 10.1441 4.4468C9.64153 5.66006 8.90493 6.76245 7.97635 7.69103C7.04776 8.61962 5.94537 9.35621 4.73211 9.85876C3.51886 10.3613 2.2185 10.62 0.905279 10.62L0.905273 20.6199C3.53171 20.6199 6.13244 20.1026 8.55895 19.0976C10.9855 18.0925 13.1902 16.6193 15.0474 14.7621C16.9046 12.9049 18.3778 10.7001 19.3829 8.27363C20.388 5.84712 20.9053 3.24637 20.9053 0.619934L10.9053 0.619965Z" fill="currentColor" fillRule="evenodd" />
          </svg>
          DevTools
        </div>

        <div className="space-y-6">
          <h1 className="auth-headline" key={mode}>
            {HEADLINES[mode].map(([word, kind], i) => (
              <span key={word} className={`auth-word ${kind}`} style={{ ['--i' as string]: i }}>
                {word}
              </span>
            ))}
          </h1>
          <p className="auth-sub">
            Keep every developer tool, doc and design source in one place, then hand the right ones to Claude.
          </p>
          <div className="h-6" aria-live="polite">
            <div className="auth-prop" key={`${mode}-${propIndex}`}>
              <span className="dot" />
              {props[propIndex]}
            </div>
          </div>
        </div>

        <div className="auth-tiles" aria-hidden="true">
          {TILES.map((t) => (
            <div key={t.name} className="auth-tile" style={{ ...t.style, ['--d' as string]: t.d }}>
              <span className="chip">{t.chip}</span>
              <span>
                <div className="name">{t.name}</div>
                <div className="meta">{t.meta}</div>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Right: form ── */}
      <section className="auth-formside">
        <div className="auth-mobile-hero" aria-hidden="true">
          <div className="auth-serif">dev<span>tools</span></div>
        </div>
        <div className="auth-card">
          <div className="auth-stagger space-y-5">

            <div style={{ ['--s' as string]: 1 }} className="auth-tabs" role="tablist" aria-label="Sign in or create account">
              <span className={`auth-pill ${isSignUp ? 'right' : ''}`} />
              <button type="button" role="tab" aria-selected={!isSignUp} onClick={() => goto(false)}>Sign in</button>
              <button type="button" role="tab" aria-selected={isSignUp} onClick={() => goto(true)}>Create account</button>
            </div>

            <div style={{ ['--s' as string]: 2 }}>
              <h2 className="auth-heading">
                {isSignUp ? (
                  <>
                    <span className="light">Create your</span> <span className="strong">account</span>
                  </>
                ) : (
                  <>
                    <span className="light">Welcome</span> <span className="strong">back,</span> <span className="light">builder</span>
                  </>
                )}
              </h2>
              <p className="mt-1.5 text-sm text-white/55">
                {isSignUp ? 'Your tools hit different when Claude can find them.' : 'Sign in to keep building your toolbox.'}
              </p>
            </div>

            <div style={{ ['--s' as string]: 3 }} className="space-y-4">
              {IN_APP && <NativeGoogleButton />}
              {isSignUp ? (
                <SignUp routing="path" path="/login/sign-up" signInUrl="/login" fallbackRedirectUrl="/" appearance={clerkAppearance} />
              ) : (
                <SignIn routing="path" path="/login" signUpUrl="/login/sign-up" fallbackRedirectUrl="/" appearance={clerkAppearance} />
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

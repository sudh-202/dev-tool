import { LoadingAnimation } from '@/components/ui/LoadingAnimation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SignIn, SignUp, useAuth, useClerk } from '@clerk/react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Fingerprint } from 'lucide-react';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { readReturn } from '@/lib/loginReturn';
import './auth.css';

type OrbitTool = { slug: string; name: string; cat: string; desc: string };

// Four orbits around the DevTools hub. Inner rings turn faster; alternate rings turn the other way.
/** Keep a tile's info card inside the orbit area: open it below near the top edge and nudge it sideways near the left/right edges. */
function place(tile: HTMLElement) {
  const box = tile.closest('.auth-orbit')?.getBoundingClientRect()
  if (!box) return
  const r = tile.getBoundingClientRect()
  const cx = r.left + r.width / 2 - box.left
  const half = 108 + 8 // half the card width plus a little margin
  const maxX = box.width * 0.88 - half
  const clamped = Math.min(Math.max(cx, half), Math.max(maxX, half))
  tile.style.setProperty('--dx', `${Math.round(clamped - cx)}px`)
  tile.dataset.flip = r.top - box.top < 150 ? '1' : ''
}

const ORBITS: { r: string; dur: string; reverse: boolean; offset: number; tools: OrbitTool[] }[] = [
  {
    r: '8rem', dur: '45s', reverse: false, offset: 20,
    tools: [
      { slug: 'claude', name: 'Claude', cat: 'AI', desc: 'Anthropic\'s assistant for code, writing and analysis.' },
      { slug: 'figma', name: 'Figma', cat: 'Design', desc: 'Collaborative interface design and prototyping.' },
      { slug: 'shadcnui', name: 'shadcn/ui', cat: 'Components', desc: 'Copy-paste React components built on Radix and Tailwind.' },
      { slug: 'github', name: 'GitHub', cat: 'Code', desc: 'Git hosting, pull requests and CI with Actions.' },
      { slug: 'cursor', name: 'Cursor', cat: 'Editor', desc: 'AI-first code editor built on VS Code.' },
    ],
  },
  {
    r: '13.5rem', dur: '70s', reverse: true, offset: 0,
    tools: [
      { slug: 'vercel', name: 'Vercel', cat: 'Deploy', desc: 'Frontend hosting with preview deploys on every push.' },
      { slug: 'react', name: 'React', cat: 'UI library', desc: 'Component-based library for building interfaces.' },
      { slug: 'neon', name: 'Neon', cat: 'Database', desc: 'Serverless Postgres with branching.' },
      { slug: 'tailwindcss', name: 'Tailwind CSS', cat: 'Styling', desc: 'Utility-first CSS framework.' },
      { slug: 'typescript', name: 'TypeScript', cat: 'Language', desc: 'JavaScript with static types.' },
      { slug: 'clerk', name: 'Clerk', cat: 'Auth', desc: 'Drop-in sign-in, users and sessions.' },
      { slug: 'nextdotjs', name: 'Next.js', cat: 'Framework', desc: 'React framework with routing and server rendering.' },
      { slug: 'supabase', name: 'Supabase', cat: 'Backend', desc: 'Postgres, auth, storage and realtime in one.' },
    ],
  },
  {
    r: '19rem', dur: '100s', reverse: false, offset: 10,
    tools: [
      { slug: 'stripe', name: 'Stripe', cat: 'Payments', desc: 'Payments, subscriptions and invoicing APIs.' },
      { slug: 'notion', name: 'Notion', cat: 'Docs', desc: 'Notes, docs and wikis in one workspace.' },
      { slug: 'linear', name: 'Linear', cat: 'Planning', desc: 'Fast issue tracking for product teams.' },
      { slug: 'framer', name: 'Framer', cat: 'Motion', desc: 'Design and publish animated websites.' },
      { slug: 'vite', name: 'Vite', cat: 'Build', desc: 'Fast dev server and bundler for the web.' },
      { slug: 'postgresql', name: 'PostgreSQL', cat: 'Database', desc: 'The open-source relational database.' },
      { slug: 'prisma', name: 'Prisma', cat: 'ORM', desc: 'Type-safe database client for Node.js.' },
      { slug: 'docker', name: 'Docker', cat: 'DevOps', desc: 'Package and run apps in containers.' },
      { slug: 'cloudflare', name: 'Cloudflare', cat: 'Edge', desc: 'CDN, DNS, Workers and security at the edge.' },
      { slug: 'storybook', name: 'Storybook', cat: 'Components', desc: 'Build and document UI components in isolation.' },
      { slug: 'radixui', name: 'Radix UI', cat: 'Components', desc: 'Unstyled, accessible React primitives.' },
    ],
  },
  {
    r: '24.5rem', dur: '140s', reverse: true, offset: 6,
    tools: [
      { slug: 'googlegemini', name: 'Gemini', cat: 'AI', desc: 'Google\'s multimodal AI models.' },
      { slug: 'huggingface', name: 'Hugging Face', cat: 'AI', desc: 'Open models, datasets and Spaces.' },
      { slug: 'ollama', name: 'Ollama', cat: 'AI', desc: 'Run open language models locally.' },
      { slug: 'langchain', name: 'LangChain', cat: 'AI', desc: 'Framework for building LLM apps and agents.' },
      { slug: 'githubcopilot', name: 'Copilot', cat: 'AI', desc: 'AI pair programmer inside your editor.' },
      { slug: 'threedotjs', name: 'Three.js', cat: '3D', desc: 'WebGL 3D graphics for the browser.' },
      { slug: 'greensock', name: 'GSAP', cat: 'Motion', desc: 'GSAP, the JavaScript animation platform.' },
      { slug: 'astro', name: 'Astro', cat: 'Framework', desc: 'Content-first sites that ship less JavaScript.' },
      { slug: 'svelte', name: 'Svelte', cat: 'Framework', desc: 'Compiler-based UI framework.' },
      { slug: 'vuedotjs', name: 'Vue', cat: 'Framework', desc: 'Progressive JavaScript framework.' },
      { slug: 'bun', name: 'Bun', cat: 'Runtime', desc: 'Fast JavaScript runtime, bundler and test runner.' },
      { slug: 'nodedotjs', name: 'Node.js', cat: 'Runtime', desc: 'JavaScript on the server.' },
      { slug: 'redis', name: 'Redis', cat: 'Database', desc: 'In-memory data store and cache.' },
      { slug: 'mongodb', name: 'MongoDB', cat: 'Database', desc: 'Document database for JSON-like data.' },
      { slug: 'firebase', name: 'Firebase', cat: 'Backend', desc: 'Google\'s app backend: auth, database, hosting.' },
      { slug: 'netlify', name: 'Netlify', cat: 'Deploy', desc: 'Git-based hosting for web projects.' },
      { slug: 'sentry', name: 'Sentry', cat: 'Monitoring', desc: 'Error tracking and performance monitoring.' },
      { slug: 'posthog', name: 'PostHog', cat: 'Analytics', desc: 'Product analytics, session replay and flags.' },
      { slug: 'dribbble', name: 'Dribbble', cat: 'Inspiration', desc: 'Design shots and inspiration from designers.' },
      { slug: 'webflow', name: 'Webflow', cat: 'No-code', desc: 'Visual website builder with CMS.' },
    ],
  },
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
    lastAuthenticationStrategyBadge: '!bg-[#00a8e8] !text-[#0b1424] !font-semibold',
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
          navigate('/login');
          return;
        }
        if (res.firstFactorVerification.status === 'transferable' && clerk.client) {
          const su = await clerk.client.signUp.create({ transfer: true });
          if (su.status === 'complete' && su.createdSessionId) {
            await clerk.setActive({ session: su.createdSessionId });
            navigate('/login');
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
  const [pops, setPops] = useState<Record<string, number>>({});
  // the rings scale to the orbit area's height (--oh) so the outer ring's logos never crop at the top
  const orbitObserver = useRef<ResizeObserver | null>(null);
  const orbitRef = useCallback((el: HTMLDivElement | null) => {
    orbitObserver.current?.disconnect();
    orbitObserver.current = null;
    if (!el) return;
    const set = () => el.style.setProperty('--oh', `${el.clientHeight}px`);
    set();
    orbitObserver.current = new ResizeObserver(set);
    orbitObserver.current.observe(el);
  }, []);
  const { isLoaded, isSignedIn } = useAuth();
  const { isAdmin } = useIsAdmin();
  const finishing = pathname.includes('sso-callback') || (isLoaded && isSignedIn);

  const pop = (slug: string) => {
    setPops((p) => ({ ...p, [slug]: Date.now() }));
    window.setTimeout(() => setPops((p) => { const n = { ...p }; if (n[slug] && Date.now() - n[slug] >= 2400) delete n[slug]; return n; }), 2500);
  };

  useEffect(() => {
    setPropIndex(0);
    const id = window.setInterval(() => setPropIndex((i) => (i + 1) % props.length), 3200);
    return () => window.clearInterval(id);
  }, [props]);

  // Signed in already (e.g. back from Google): skip the form and go back to where they were, or the dashboard.
  if (isLoaded && isSignedIn && !pathname.includes('sso-callback')) return <Navigate to={readReturn() ?? (isAdmin ? '/admin' : '/')} replace />;

  const goto = (signUp: boolean) => navigate(signUp ? '/login/sign-up' : '/login');

  return (
    <div ref={rootRef} className="auth-page">
      {finishing && <LoadingAnimation label="Signing you in" />}
      <div className="auth-dots" aria-hidden="true" />

      {/* ── Left: brand stage ── */}
      <section className="auth-stage">
        <div className="auth-scan" aria-hidden="true">
          <svg className="corners" viewBox="0 0 100 100">
            <path d="M4 26V10a5 5 0 0 1 5-5h17M74 5h17a5 5 0 0 1 5 5v16M96 74v16a5 5 0 0 1-5 5H74M26 95H9a5 5 0 0 1-5-5V74" />
          </svg>
          <Fingerprint className="fp fp-base" strokeWidth={1.5} absoluteStrokeWidth={false} />
          <Fingerprint className="fp fp-lit" strokeWidth={1.5} />
          <span className="beam" />
        </div>

        <div className="auth-wordmark auth-serif" aria-hidden="true">tools</div>

        <Link to="/" aria-label="DevTools home" className="auth-brand w-fit">
          <svg viewBox="0 0 42 41" width="30" height="30" aria-hidden="true">
            <path d="M26.461 12.3052C24.8165 11.2064 22.8831 10.6199 20.9053 10.6199V0.619934C24.8609 0.619934 28.7277 1.79291 32.0167 3.99054C35.3056 6.18817 37.8691 9.31174 39.3829 12.9663C40.8966 16.6208 41.2927 20.6421 40.521 24.5217C39.7493 28.4014 37.8444 31.965 35.0474 34.7621C32.2503 37.5591 28.6867 39.4639 24.8071 40.2356C20.9275 41.0073 16.9061 40.6113 13.2516 39.0975C9.59708 37.5838 6.47351 35.0203 4.27588 31.7313C2.07825 28.4423 0.905273 24.5756 0.905273 20.6199H10.9053C10.9053 22.5977 11.4918 24.5311 12.5906 26.1756C13.6894 27.8201 15.2512 29.1018 17.0784 29.8587C18.9057 30.6156 20.9164 30.8136 22.8562 30.4278C24.796 30.0419 26.5778 29.0895 27.9763 27.691C29.3749 26.2925 30.3273 24.5106 30.7131 22.5708C31.099 20.631 30.9009 18.6204 30.1441 16.7931C29.3872 14.9658 28.1055 13.404 26.461 12.3052Z" fill="currentColor" fillRule="evenodd" />
            <path d="M10.9053 0.619965C10.9053 1.93318 10.6466 3.23354 10.1441 4.4468C9.64153 5.66006 8.90493 6.76245 7.97635 7.69103C7.04776 8.61962 5.94537 9.35621 4.73211 9.85876C3.51886 10.3613 2.2185 10.62 0.905279 10.62L0.905273 20.6199C3.53171 20.6199 6.13244 20.1026 8.55895 19.0976C10.9855 18.0925 13.1902 16.6193 15.0474 14.7621C16.9046 12.9049 18.3778 10.7001 19.3829 8.27363C20.388 5.84712 20.9053 3.24637 20.9053 0.619934L10.9053 0.619965Z" fill="currentColor" fillRule="evenodd" />
          </svg>
          DevTools
        </Link>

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

        <div className="auth-orbit" ref={orbitRef}>
          <div className="hub" aria-hidden="true">
            <svg viewBox="0 0 42 41" width="34" height="34">
              <path d="M26.461 12.3052C24.8165 11.2064 22.8831 10.6199 20.9053 10.6199V0.619934C24.8609 0.619934 28.7277 1.79291 32.0167 3.99054C35.3056 6.18817 37.8691 9.31174 39.3829 12.9663C40.8966 16.6208 41.2927 20.6421 40.521 24.5217C39.7493 28.4014 37.8444 31.965 35.0474 34.7621C32.2503 37.5591 28.6867 39.4639 24.8071 40.2356C20.9275 41.0073 16.9061 40.6113 13.2516 39.0975C9.59708 37.5838 6.47351 35.0203 4.27588 31.7313C2.07825 28.4423 0.905273 24.5756 0.905273 20.6199H10.9053C10.9053 22.5977 11.4918 24.5311 12.5906 26.1756C13.6894 27.8201 15.2512 29.1018 17.0784 29.8587C18.9057 30.6156 20.9164 30.8136 22.8562 30.4278C24.796 30.0419 26.5778 29.0895 27.9763 27.691C29.3749 26.2925 30.3273 24.5106 30.7131 22.5708C31.099 20.631 30.9009 18.6204 30.1441 16.7931C29.3872 14.9658 28.1055 13.404 26.461 12.3052Z" fill="currentColor" fillRule="evenodd" />
              <path d="M10.9053 0.619965C10.9053 1.93318 10.6466 3.23354 10.1441 4.4468C9.64153 5.66006 8.90493 6.76245 7.97635 7.69103C7.04776 8.61962 5.94537 9.35621 4.73211 9.85876C3.51886 10.3613 2.2185 10.62 0.905279 10.62L0.905273 20.6199C3.53171 20.6199 6.13244 20.1026 8.55895 19.0976C10.9855 18.0925 13.1902 16.6193 15.0474 14.7621C16.9046 12.9049 18.3778 10.7001 19.3829 8.27363C20.388 5.84712 20.9053 3.24637 20.9053 0.619934L10.9053 0.619965Z" fill="currentColor" fillRule="evenodd" />
            </svg>
          </div>
          {ORBITS.map((orbit, ri) => (
            <div
              key={ri}
              className={`ring${orbit.reverse ? ' reverse' : ''}`}
              style={{ ['--r' as string]: orbit.r, ['--f' as string]: parseFloat(orbit.r) / 24.5, ['--dur' as string]: orbit.dur }}
            >
              {orbit.tools.map((t, i) => (
                <div key={t.slug} className="slot" style={{ ['--a' as string]: `${(360 / orbit.tools.length) * i + orbit.offset}deg` }}>
                  <button
                    type="button"
                    className="auth-tile"
                    aria-label={`${t.name}: ${t.cat}. ${t.desc}`}
                    data-open={pops[t.slug] ? '' : undefined}
                    onClick={(e) => { place(e.currentTarget); pop(t.slug) }}
                    onPointerEnter={(e) => place(e.currentTarget)}
                    onFocus={(e) => place(e.currentTarget)}
                  >
                    <span className="chip" key={pops[t.slug] || 0} data-pop={pops[t.slug] ? 'on' : 'off'}>
                      <img
                        src={`https://cdn.simpleicons.org/${t.slug}`}
                        alt=""
                        width={24}
                        height={24}
                        loading="lazy"
                        draggable={false}
                        onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                      />
                    </span>
                    <span className="info" aria-hidden="true">
                      <b>{t.name}</b>
                      <em>{t.cat}</em>
                      <span>{t.desc}</span>
                    </span>
                    {pops[t.slug] ? (
                      <span className="burst" key={`b${pops[t.slug]}`} aria-hidden="true">
                        <u />
                        {Array.from({ length: 10 }, (_, k) => <i key={k} style={{ ['--k' as string]: `${k * 36}deg` }} />)}
                      </span>
                    ) : null}
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ── Right: form ── */}
      <section className="auth-formside">
        <div className="auth-mobile-hero">
          <Link to="/" aria-label="DevTools home" className="auth-serif block">dev<span>tools</span></Link>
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

            <div className="space-y-4">
              {!isLoaded && (
                <div className="auth-skel" aria-hidden="true">
                  <i /><i /><b /><i /><i /><i className="cta" />
                </div>
              )}
              {isLoaded && IN_APP && <NativeGoogleButton />}
              {isLoaded && (isSignUp ? (
                <SignUp routing="path" path="/login/sign-up" signInUrl="/login" fallbackRedirectUrl="/login" appearance={clerkAppearance} />
              ) : (
                <SignIn routing="path" path="/login" signUpUrl="/login/sign-up" fallbackRedirectUrl="/login" appearance={clerkAppearance} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

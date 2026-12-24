import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom'
import { ClerkProvider } from '@clerk/react'
import App from './App'
import { LoadErrorBoundary } from './components/LoadErrorBoundary'
const Login = lazy(() => import('./pages/Login'))
import './index.css'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined

function Root() {
  const navigate = useNavigate()

  if (!PUBLISHABLE_KEY) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <p className="max-w-md text-sm text-muted-foreground">
          Sign-in is not configured. Set <code>VITE_CLERK_PUBLISHABLE_KEY</code> in <code>.env</code> and restart the dev server.
        </p>
      </div>
    )
  }

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/login"
      signUpUrl="/login/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
    >
      <Routes>
        <Route path="/login/*" element={<Suspense fallback={null}><Login /></Suspense>} />
        <Route path="/*" element={<App />} />
      </Routes>
    </ClerkProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LoadErrorBoundary>
      <Router>
        <Root />
      </Router>
    </LoadErrorBoundary>
  </React.StrictMode>,
)

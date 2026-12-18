import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { LoadingAnimation } from '@/components/ui/LoadingAnimation';

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <LoadingAnimation label="Checking your session" />;
  }

  if (!isSignedIn) return <Navigate to="/login" replace />;

  return <>{children}</>;
}

import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@clerk/react';
import { rememberReturn } from '@/lib/loginReturn';

/** Runs `open` for signed-in people. Everyone else signs in first and comes back to `returnTo`. */
export const useAddGate = () => {
  const { isSignedIn } = useAuth();
  const navigate = useNavigate();
  return (returnTo: string, open: () => void) => {
    if (isSignedIn) return open();
    rememberReturn(returnTo);
    navigate('/login');
  };
};

/** Opens a page's add form when its address ends in `?add=1`, then tidies the address. */
export const useOpenOnAddParam = (open: () => void) => {
  const { isLoaded, isSignedIn } = useAuth();
  const [params, setParams] = useSearchParams();
  const wanted = params.has('add');
  useEffect(() => {
    if (!wanted || !isLoaded) return;
    if (isSignedIn) open();
    setParams(
      (p) => {
        p.delete('add');
        return p;
      },
      { replace: true }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, isLoaded, isSignedIn]);
};

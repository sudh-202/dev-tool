import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="dt-dots flex min-h-screen flex-col items-center justify-center gap-5 bg-[#00a8e8] px-6 text-center text-[#0b1424]">
      <Link to="/" aria-label="DevTools home" className="flex flex-col items-center gap-5">
      <Logo link={false} showText={false} size={44} />
      <span className="font-display text-3xl leading-none text-white">dev<span className="text-[#0b1424]">tools</span></span>
      </Link>
      <h1 className="font-display text-8xl leading-none text-white sm:text-9xl">404</h1>
      <p className="max-w-sm text-base font-semibold">That page wandered off. Let&apos;s get you back to your toolbox.</p>
      <Link to="/" className="rounded-full bg-[#0b1424] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#162340]">
        Back to the dashboard
      </Link>
    </div>
  );
};

export default NotFound;

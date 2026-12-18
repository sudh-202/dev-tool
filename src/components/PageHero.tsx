import { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface PageHeroProps {
  title: string;
  /** Last word(s), shown in italics like the login headline. */
  accent?: string;
  subtitle?: ReactNode;
  /** Show a pill "back" button; true goes back one page, a string goes to that route. */
  back?: boolean | string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** The flat sky header card every page opens with, matching the sign-in page. */
export function PageHero({ title, accent, subtitle, back, actions, children, className = '' }: PageHeroProps) {
  const navigate = useNavigate();
  return (
    <header className={`dt-hero ${className}`}>
      <svg viewBox="0 0 42 41" aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-56 w-56 opacity-[0.09]">
        <path fill="#0b1424" fillRule="evenodd" d="M26.461 12.3052C24.8165 11.2064 22.8831 10.6199 20.9053 10.6199V0.619934C24.8609 0.619934 28.7277 1.79291 32.0167 3.99054C35.3056 6.18817 37.8691 9.31174 39.3829 12.9663C40.8966 16.6208 41.2927 20.6421 40.521 24.5217C39.7493 28.4014 37.8444 31.965 35.0474 34.7621C32.2503 37.5591 28.6867 39.4639 24.8071 40.2356C20.9275 41.0073 16.9061 40.6113 13.2516 39.0975C9.59708 37.5838 6.47351 35.0203 4.27588 31.7313C2.07825 28.4423 0.905273 24.5756 0.905273 20.6199H10.9053C10.9053 22.5977 11.4918 24.5311 12.5906 26.1756C13.6894 27.8201 15.2512 29.1018 17.0784 29.8587C18.9057 30.6156 20.9164 30.8136 22.8562 30.4278C24.796 30.0419 26.5778 29.0895 27.9763 27.691C29.3749 26.2925 30.3273 24.5106 30.7131 22.5708C31.099 20.631 30.9009 18.6204 30.1441 16.7931C29.3872 14.9658 28.1055 13.404 26.461 12.3052Z" />
        <path fill="#0b1424" fillRule="evenodd" d="M10.9053 0.619965C10.9053 1.93318 10.6466 3.23354 10.1441 4.4468C9.64153 5.66006 8.90493 6.76245 7.97635 7.69103C7.04776 8.61962 5.94537 9.35621 4.73211 9.85876C3.51886 10.3613 2.2185 10.62 0.905279 10.62L0.905273 20.6199C3.53171 20.6199 6.13244 20.1026 8.55895 19.0976C10.9855 18.0925 13.1902 16.6193 15.0474 14.7621C16.9046 12.9049 18.3778 10.7001 19.3829 8.27363C20.388 5.84712 20.9053 3.24637 20.9053 0.619934L10.9053 0.619965Z" />
      </svg>

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {back && (
            <button
              type="button"
              onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
              className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#0b1424] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#162340]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          )}
          <h1 className="text-4xl leading-[1.05] sm:text-5xl">
            {title}
            {accent && <> <em>{accent}</em></>}
          </h1>
          {subtitle && <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed">{subtitle}</p>}
        </div>
        {actions && <div className="relative flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="relative mt-4">{children}</div>}
    </header>
  );
}

export { Link };

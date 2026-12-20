import { useLocation, useNavigate } from 'react-router-dom';
import { Heart, Home, LayoutGrid, Menu, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Ask the sidebar drawer to open (it listens for this event). */
export const OPEN_MENU_EVENT = 'devtools:open-menu';
/** Ask the dashboard to open the "Add tool" form. */
export const ADD_TOOL_EVENT = 'devtools:add-tool';

export const openMobileMenu = () => window.dispatchEvent(new Event(OPEN_MENU_EVENT));

/** Bottom navigation for phones: the main places one thumb-tap away. Hidden from md up. */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onDashboard = pathname === '/' || ['/favorites', '/recent', '/categories'].includes(pathname) || pathname.startsWith('/category/');

  const addTool = () => {
    if (onDashboard) window.dispatchEvent(new Event(ADD_TOOL_EVENT));
    else navigate('/?add=1');
  };

  const Tab = ({ to, label, icon: Icon, active }: { to: string; label: string; icon: typeof Home; active: boolean }) => (
    <button
      type="button"
      onClick={() => { navigate(to); window.scrollTo({ top: 0 }); }}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[0.6875rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'text-primary' : 'text-foreground/60 active:text-foreground'
      )}
    >
      <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', active && 'bg-primary/15')}>
        <Icon className="h-[1.15rem] w-[1.15rem]" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
      </span>
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-md items-center px-2">
        <Tab to="/" label="Home" icon={Home} active={pathname === '/'} />
        <Tab to="/categories" label="Categories" icon={LayoutGrid} active={pathname === '/categories' || pathname.startsWith('/category/')} />
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={addTool}
            aria-label="Add a tool"
            className="-mt-7 grid h-14 w-14 place-items-center rounded-full border-4 border-background bg-primary text-primary-foreground shadow-[0_10px_24px_-8px_hsl(var(--primary))] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="h-6 w-6" strokeWidth={2.6} aria-hidden="true" />
          </button>
        </div>
        <Tab to="/favorites" label="Favorites" icon={Heart} active={pathname === '/favorites'} />
        <button
          type="button"
          onClick={openMobileMenu}
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-[0.6875rem] font-semibold text-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
        >
          <span className="grid h-7 w-12 place-items-center rounded-full">
            <Menu className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
          </span>
          Menu
        </button>
      </div>
    </nav>
  );
}

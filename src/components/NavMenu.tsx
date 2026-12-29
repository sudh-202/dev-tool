import { useEffect, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cn } from '@/lib/utils';

export interface NavItem {
  path: string;
  label: string;
  mark: ReactNode;
}

interface Props {
  id: string;
  label: string;
  icon: ReactNode;
  color: string;
  paths: NavItem[];
  openAtFirst?: boolean;
  onNavigate: () => void;
}

/** A sidebar menu that opens in place to show its pages. */
export function NavMenu({ id, label, icon, color, paths, openAtFirst = false, onNavigate }: Props) {
  const [open, setOpen] = useLocalStorage(`sidebar-menu-${id}`, openAtFirst);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inside = paths.some((p) => p.path === pathname);

  // Arriving on one of its pages shows where you are.
  useEffect(() => {
    if (inside) setOpen(true);
  }, [inside]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="w-full justify-between h-9 px-2 sm:px-3 font-normal text-sm">
          <span className="flex min-w-0 items-center">
            <span className={cn('mr-2 grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[#0B1424]', color)}>{icon}</span>
            <span className="truncate text-sidebar-foreground">{label}</span>
          </span>
          <ChevronDown className={cn('h-4 w-4 text-sidebar-foreground/60 transition-transform', open && 'rotate-180')} />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-1 pl-4 pt-1">
        {paths.map((item) => (
          <Button
            key={item.path}
            variant={pathname === item.path ? 'secondary' : 'ghost'}
            className="w-full justify-start h-9 gap-2 px-2 sm:px-3 font-normal text-sm"
            onClick={() => {
              navigate(item.path);
              onNavigate();
            }}
          >
            {item.mark}
            <span className="truncate text-sidebar-foreground">{item.label}</span>
          </Button>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

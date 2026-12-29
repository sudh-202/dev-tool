import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Github, Inbox, Lightbulb, Plus, Sparkles } from 'lucide-react';
import { ADD_TOOL_EVENT } from '@/components/MobileTabBar';
import { ADD_PATH, clearReturn } from '@/lib/loginReturn';
import { cn } from '@/lib/utils';
import { useAddGate } from './useAdd';

// The forms load on demand: they bring the category lists along, which the dashboard does not need.
const SubmissionDialog = lazy(() => import('./SubmissionDialog').then((m) => ({ default: m.SubmissionDialog })));
const YourSubmissionsDialog = lazy(() => import('./YourSubmissionsDialog').then((m) => ({ default: m.YourSubmissionsDialog })));

const pill =
  'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-4';

/** One line on every page: you can add your own things, and offer them to everyone. */
export function ContributeBar({ onDashboard = false, className }: { onDashboard?: boolean; className?: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const gate = useAddGate();
  const [open, setOpen] = useState<'repo' | 'skill' | 'mine' | null>(null);
  const close = () => setOpen(null);

  // Back on a normal page: a sign-in that was not finished should not lead anywhere later on.
  useEffect(clearReturn, []);

  const addTool = () => gate(ADD_PATH.tool, () => (onDashboard ? window.dispatchEvent(new Event(ADD_TOOL_EVENT)) : navigate(ADD_PATH.tool)));
  const showMine = () => gate(pathname, () => setOpen('mine'));

  return (
    <aside
      aria-label="Add your own"
      className={cn('mx-3 mt-3 flex flex-col gap-2 rounded-3xl border border-border bg-card px-3 py-2.5 sm:mx-6 sm:px-4 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-2', className)}
    >
      <p className="text-[13px] font-medium leading-snug text-foreground text-balance">
        Add your own tools, repos and skills. Keep them, or send them to the admin to publish for everyone.
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <button type="button" onClick={addTool} className={cn(pill, 'bg-secondary text-secondary-foreground hover:bg-secondary/80')}>
          <Plus className="h-4 w-4" aria-hidden="true" /> <span className="sr-only">Add a </span>Tool
        </button>
        <button type="button" onClick={() => gate(ADD_PATH.repo, () => setOpen('repo'))} className={cn(pill, 'bg-secondary text-secondary-foreground hover:bg-secondary/80')}>
          <Github className="h-4 w-4" aria-hidden="true" /> <span className="sr-only">Add a </span>GitHub repo
        </button>
        <button type="button" onClick={() => gate(ADD_PATH.skill, () => setOpen('skill'))} className={cn(pill, 'bg-secondary text-secondary-foreground hover:bg-secondary/80')}>
          <Sparkles className="h-4 w-4" aria-hidden="true" /> <span className="sr-only">Add an </span>AI skill
        </button>
        <button type="button" onClick={() => navigate('/suggest')} className={cn(pill, 'bg-primary text-primary-foreground hover:bg-primary/90')}>
          <Lightbulb className="h-4 w-4" aria-hidden="true" /> Suggest a tool
        </button>
        <button type="button" onClick={showMine} title="Your submissions" className={cn(pill, 'ml-auto justify-center text-foreground hover:bg-muted max-sm:w-11 max-sm:px-0')}>
          <Inbox className="h-4 w-4" aria-hidden="true" /> <span className="max-sm:sr-only">Your submissions</span>
        </button>
      </div>
      <Suspense fallback={null}>
        {(open === 'repo' || open === 'skill') && <SubmissionDialog kind={open} onClose={close} />}
        {open === 'mine' && <YourSubmissionsDialog onClose={close} />}
      </Suspense>
    </aside>
  );
}

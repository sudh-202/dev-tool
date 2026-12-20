import { useId } from 'react';
import { cn } from '@/lib/utils';

export type Agent = 'claude' | 'codex' | 'gemini';

export const AGENT_LABEL: Record<Agent, string> = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };

/** Claude's radiating spark, drawn as round-capped rays. */
export function ClaudeMark({ size = 16, className }: { size?: number; className?: string }) {
  const rays = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      {rays.map((r, i) => (
        <line
          key={r}
          x1="12"
          y1="12"
          x2="12"
          y2={i % 2 ? 4.2 : 2.4}
          stroke="#D97757"
          strokeWidth="2.4"
          strokeLinecap="round"
          transform={`rotate(${r} 12 12)`}
        />
      ))}
    </svg>
  );
}

/** Gemini's four-point sparkle with its blue-to-rose sweep. */
export function GeminiMark({ size = 16, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4285F4" />
          <stop offset="0.55" stopColor="#9B72CB" />
          <stop offset="1" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path d="M12 1C12 7.1 16.9 12 23 12C16.9 12 12 16.9 12 23C12 16.9 7.1 12 1 12C7.1 12 12 7.1 12 1Z" fill={`url(#g${id})`} />
    </svg>
  );
}

/** Codex: a scalloped lavender-to-blue cloud with a white terminal prompt. */
export function CodexMark({ size = 16, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`c${id}`} x1="12" y1="1" x2="12" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#C7B4F7" />
          <stop offset="0.45" stopColor="#7E8CF9" />
          <stop offset="1" stopColor="#3D5BF2" />
        </linearGradient>
      </defs>
      <g fill={`url(#c${id})`}>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12.0" cy="5.4" r="4.6" />
        <circle cx="16.24" cy="6.94" r="4.6" />
        <circle cx="18.5" cy="10.85" r="4.6" />
        <circle cx="17.72" cy="15.3" r="4.6" />
        <circle cx="14.26" cy="18.2" r="4.6" />
        <circle cx="9.74" cy="18.2" r="4.6" />
        <circle cx="6.28" cy="15.3" r="4.6" />
        <circle cx="5.5" cy="10.85" r="4.6" />
        <circle cx="7.76" cy="6.94" r="4.6" />
      </g>
      <path d="M8 9.2L10.8 12L8 14.8" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M12.6 14.8H16.2" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function AgentMark({ agent, size = 16, className }: { agent: Agent; size?: number; className?: string }) {
  if (agent === 'claude') return <ClaudeMark size={size} className={className} />;
  if (agent === 'gemini') return <GeminiMark size={size} className={className} />;
  return <CodexMark size={size} className={className} />;
}

/** Claude, Gemini and Codex side by side on one white pill: the menu icon for AI skills. `size` is the height. */
export function AgentTrio({ size = 24, className }: { size?: number; className?: string }) {
  const mark = Math.round(size * 0.66);
  const gap = Math.max(1, Math.round(size * 0.06));
  const padX = Math.round(size * 0.2);
  return (
    <span
      className={cn('inline-flex shrink-0 items-center rounded-full bg-white shadow-[inset_0_0_0_1.5px_rgba(11,20,36,0.14)]', className)}
      style={{ height: size, gap, paddingLeft: padX, paddingRight: padX }}
      aria-hidden="true"
    >
      <ClaudeMark size={mark} />
      <GeminiMark size={mark} />
      <CodexMark size={mark} />
    </span>
  );
}

/**
 * One tile that morphs Claude → Gemini → Codex → Claude, one second each. Shows only Claude when the
 * visitor prefers reduced motion. `size` is the tile; the mark fills about two thirds of it.
 */
export function AgentCycle({ size = 24, filled = false, className }: { size?: number; filled?: boolean; className?: string }) {
  // Filled: a solid navy tile like the other sidebar icons, with the mark nearly filling it.
  const mark = Math.round(size * (filled ? 0.78 : 0.7));
  return (
    <span
      className={cn(
        'agent-cycle relative inline-grid shrink-0 place-items-center rounded-lg',
        filled ? 'bg-[#0B1424] dark:bg-white' : 'bg-white shadow-[inset_0_0_0_1.5px_rgba(11,20,36,0.12)]',
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <ClaudeMark size={mark} />
      <GeminiMark size={mark} />
      <CodexMark size={mark} />
    </span>
  );
}

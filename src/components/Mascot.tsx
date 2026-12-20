import type { ReactNode } from 'react';
import { FrameMascot, hasFrameMascot } from '@/components/mascots/FrameMascot';
import { categoryColor } from '@/lib/categoryColors';
import { cn } from '@/lib/utils';
import { ANIMALS, SPARE_ANIMALS, type AnimalKey } from '@/components/mascots/animals';

/**
 * The DevTools mascots: every kind of category has its own animal (a fox for Design, a robot
 * for AI, an octopus for Backend...) holding a prop that says what the category is about.
 * Motion runs always (`play="always"`) or while a `.ci-host` parent is hovered or focused
 * (`play="hover"`), and stops for people who prefer reduced motion.
 */

const N = '#0B1424'; // outline
const W = '#FFFFFF';
const Y = '#FFD166';
const R = '#FF7A45';
const G = '#22C55E';

export type MascotProp =
  | 'pen' | 'sparkle' | 'chip' | 'layout' | 'orbit' | 'window' | 'server' | 'cube' | 'infinity'
  | 'rocket' | 'hammer' | 'chart' | 'database' | 'braces' | 'gear' | 'checklist' | 'gamepad'
  | 'clapper' | 'globe' | 'bulb' | 'magnifier' | 'mail' | 'book' | 'bowl' | 'language' | 'prompt'
  | 'slides' | 'pencil' | 'star' | 'heart' | 'clock' | 'wave' | 'none';

// First match wins, so specific words come before general ones.
const RULES: Array<[RegExp, AnimalKey, MascotProp]> = [
  [/^favou?rites?$|pinned/i, 'dot', 'heart'],
  [/recent/i, 'dot', 'clock'],
  [/^(all( tools)?|other)$/i, 'dot', 'wave'],
  [/prompt2code|code gen/i, 'hedgehog', 'braces'],
  [/prompt/i, 'parrot', 'prompt'],
  [/model|machine|\bml\b|ai dev/i, 'axolotl', 'chip'],
  [/\bai\b|ai tools|gpt|llm/i, 'robot', 'sparkle'],
  [/ui framework|ui design|component|ui kit/i, 'chameleon', 'layout'],
  [/design/i, 'fox', 'pen'],
  [/animation|motion/i, 'monkey', 'orbit'],
  [/frontend|front-end|web app/i, 'cat', 'window'],
  [/backend|server/i, 'octopus', 'server'],
  [/container|docker/i, 'whale', 'cube'],
  [/devops|ci\/cd/i, 'penguin', 'infinity'],
  [/deploy|hosting/i, 'rabbit', 'rocket'],
  [/build/i, 'beaver', 'hammer'],
  [/monitor|analytic/i, 'giraffe', 'chart'],
  [/data/i, 'elephant', 'database'],
  [/\bapi\b/i, 'mouse', 'braces'],
  [/automation|workflow/i, 'bee', 'gear'],
  [/productivity|task|todo/i, 'bear', 'checklist'],
  [/unreal|3d/i, 'dragon', 'cube'],
  [/game/i, 'frog', 'gamepad'],
  [/movie|film|video/i, 'raccoon', 'clapper'],
  [/domain/i, 'turtle', 'globe'],
  [/inspir/i, 'spider', 'bulb'],
  [/research|learn|docs/i, 'owl', 'book'],
  [/\bseo\b|search/i, 'dog', 'magnifier'],
  [/email|mail/i, 'dove', 'mail'],
  [/food|recipe/i, 'panda', 'bowl'],
  [/japanese/i, 'maneki', 'language'],
  [/language|translat/i, 'parrot', 'language'],
  [/ppt|slide|present/i, 'koala', 'slides'],
  [/stationar|writing/i, 'squirrel', 'pencil'],
  [/development|\bdev\b|code/i, 'hedgehog', 'braces'],
  [/new/i, 'unicorn', 'star'],
];

export const mascotFor = (name: string): { animal: AnimalKey; prop: MascotProp } => {
  for (const [re, animal, prop] of RULES) if (re.test(name)) return { animal, prop };
  // A category nobody planned for still gets a character of its own.
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return { animal: SPARE_ANIMALS[h % SPARE_ANIMALS.length], prop: 'none' };
};

// How each prop moves.
const MOTION: Record<MascotProp, string> = {
  pen: 'write', sparkle: 'twinkle', chip: 'pulse', layout: 'none', orbit: 'spin', window: 'float',
  server: 'none', cube: 'float', infinity: 'none', rocket: 'rise', hammer: 'swing', chart: 'none',
  database: 'pulse', braces: 'pop', gear: 'spin', checklist: 'none', gamepad: 'wiggle', clapper: 'none',
  globe: 'none', bulb: 'none', magnifier: 'sweep', mail: 'float', book: 'tilt', bowl: 'none',
  language: 'pop', prompt: 'none', slides: 'pop', pencil: 'write', star: 'spin', heart: 'pulse',
  clock: 'none', wave: 'none', none: 'none',
};

const s = { stroke: N, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Prop({ kind, accent }: { kind: MascotProp; accent: string }): ReactNode {
  switch (kind) {
    case 'pen':
      return (
        <g transform="rotate(35)">
          <rect x={-4.5} y={-17} width={9} height={24} rx={2.5} fill={accent} {...s} />
          <path d="M-4.5 7 L4.5 7 L0 16 Z" fill={Y} {...s} />
          <line x1={-4.5} y1={-11} x2={4.5} y2={-11} {...s} />
        </g>
      );
    case 'pencil':
      return (
        <g transform="rotate(35)">
          <rect x={-4.5} y={-17} width={9} height={24} rx={1.5} fill={Y} {...s} />
          <path d="M-4.5 7 L4.5 7 L0 16 Z" fill={W} {...s} />
          <rect x={-4.5} y={-17} width={9} height={5} rx={1.5} fill={R} {...s} />
        </g>
      );
    case 'sparkle':
      return (
        <g>
          <path d="M0 -15 C1.5 -4 4 -1.5 15 0 C4 1.5 1.5 4 0 15 C-1.5 4 -4 1.5 -15 0 C-4 -1.5 -1.5 -4 0 -15 Z" fill={Y} {...s} />
          <path className="m-twinkle-2" d="M13 -17 C13.6 -13.6 14.4 -12.6 18 -12 C14.4 -11.4 13.6 -10.4 13 -7 C12.4 -10.4 11.6 -11.4 8 -12 C11.6 -12.6 12.4 -13.6 13 -17 Z" fill={W} stroke={N} strokeWidth={2} strokeLinejoin="round" />
        </g>
      );
    case 'star':
      return <path d="M0 -15 L4.4 -5 L15 -4.6 L6.8 2.4 L9.4 13 L0 7.2 L-9.4 13 L-6.8 2.4 L-15 -4.6 L-4.4 -5 Z" fill={Y} {...s} />;
    case 'heart':
      return <path d="M0 13 C-14 4 -15 -4 -11 -9 C-7 -13 -2 -11 0 -6 C2 -11 7 -13 11 -9 C15 -4 14 4 0 13 Z" fill="#FF5C7A" {...s} />;
    case 'chip':
      return (
        <g>
          {[-6, 0, 6].map((v) => (
            <g key={v}>
              <line x1={v} y1={-15} x2={v} y2={-11} {...s} />
              <line x1={v} y1={11} x2={v} y2={15} {...s} />
              <line x1={-15} y1={v} x2={-11} y2={v} {...s} />
              <line x1={11} y1={v} x2={15} y2={v} {...s} />
            </g>
          ))}
          <rect x={-11} y={-11} width={22} height={22} rx={4} fill={W} {...s} />
          <rect className="m-blink" x={-5} y={-5} width={10} height={10} rx={2} fill={accent} {...s} strokeWidth={2} />
        </g>
      );
    case 'layout':
      return (
        <g>
          <rect className="m-pop-a" x={-12} y={-12} width={10} height={10} rx={2.5} fill={Y} {...s} />
          <rect className="m-pop-b" x={2} y={-12} width={10} height={10} rx={2.5} fill={W} {...s} />
          <rect className="m-pop-b" x={-12} y={2} width={10} height={10} rx={2.5} fill={W} {...s} />
          <rect className="m-pop-a" x={2} y={2} width={10} height={10} rx={2.5} fill={accent} {...s} />
        </g>
      );
    case 'orbit':
      return (
        <g>
          <circle r={6} fill={Y} {...s} />
          <ellipse rx={15} ry={6} fill="none" {...s} transform="rotate(-25)" />
          <circle cx={13.5} cy={-6.5} r={3} fill={W} {...s} strokeWidth={2} />
        </g>
      );
    case 'window':
      return (
        <g>
          <rect x={-15} y={-12} width={30} height={24} rx={4} fill={W} {...s} />
          <line x1={-15} y1={-5} x2={15} y2={-5} {...s} />
          <circle cx={-10} cy={-8.5} r={1.4} fill={R} />
          <circle cx={-6} cy={-8.5} r={1.4} fill={Y} />
          <circle cx={-2} cy={-8.5} r={1.4} fill={G} />
          <rect className="m-grow" x={-10} y={0} width={20} height={3.5} rx={1.75} fill={accent} />
          <rect className="m-grow m-grow-2" x={-10} y={6} width={13} height={3.5} rx={1.75} fill={accent} />
        </g>
      );
    case 'server':
      return (
        <g>
          <rect x={-13} y={-14} width={26} height={12} rx={3} fill={W} {...s} />
          <rect x={-13} y={2} width={26} height={12} rx={3} fill={W} {...s} />
          <line x1={-8} y1={-8} x2={1} y2={-8} {...s} strokeWidth={2} />
          <line x1={-8} y1={8} x2={1} y2={8} {...s} strokeWidth={2} />
          <circle className="m-blink" cx={7} cy={-8} r={2.2} fill={G} />
          <circle className="m-blink m-blink-2" cx={7} cy={8} r={2.2} fill={G} />
        </g>
      );
    case 'cube':
      return (
        <g>
          <path d="M0 -14 L13 -7 L0 0 L-13 -7 Z" fill={Y} {...s} />
          <path d="M-13 -7 L0 0 L0 15 L-13 8 Z" fill={W} {...s} />
          <path d="M13 -7 L0 0 L0 15 L13 8 Z" fill={accent} {...s} />
        </g>
      );
    case 'infinity': {
      const d = 'M0 0 C-3 -8 -14 -8 -14 0 C-14 8 -3 8 0 0 C3 -8 14 -8 14 0 C14 8 3 8 0 0 Z';
      return (
        <g>
          <path d={d} fill="none" stroke={W} strokeWidth={9} strokeLinejoin="round" />
          <path d={d} fill="none" stroke={N} strokeWidth={5} strokeLinejoin="round" />
          <path className="m-dash" d={d} fill="none" stroke={Y} strokeWidth={3} strokeLinecap="round" pathLength={100} strokeDasharray="30 70" />
        </g>
      );
    }
    case 'rocket':
      return (
        <g transform="rotate(35)">
          <path className="m-flame" d="M-4 9 Q0 22 4 9 Z" fill={R} stroke={N} strokeWidth={2} strokeLinejoin="round" />
          <path d="M-5 3 L-10 10 L-4 9 Z M5 3 L10 10 L4 9 Z" fill={accent} {...s} strokeWidth={2} />
          <path d="M0 -17 C8 -9 8 4 5 10 L-5 10 C-8 4 -8 -9 0 -17 Z" fill={W} {...s} />
          <circle cy={-4} r={3.2} fill={accent} {...s} strokeWidth={2} />
        </g>
      );
    case 'hammer':
      return (
        <g transform="rotate(-25)">
          <rect x={-2.5} y={-6} width={5} height={22} rx={2} fill={Y} {...s} />
          <rect x={-11} y={-14} width={22} height={9} rx={2.5} fill={W} {...s} />
        </g>
      );
    case 'chart':
      return (
        <g>
          <rect className="m-bar" x={-13} y={0} width={7} height={13} rx={1.5} fill={W} {...s} />
          <rect className="m-bar m-bar-2" x={-3.5} y={-8} width={7} height={21} rx={1.5} fill={Y} {...s} />
          <rect className="m-bar m-bar-3" x={6} y={-4} width={7} height={17} rx={1.5} fill={accent} {...s} />
        </g>
      );
    case 'database':
      return (
        <g>
          <path d="M-11 -9 L-11 9 C-11 14 11 14 11 9 L11 -9" fill={W} {...s} />
          <path d="M-11 0 C-11 5 11 5 11 0" fill="none" {...s} />
          <ellipse cy={-9} rx={11} ry={4.5} fill={Y} {...s} />
        </g>
      );
    case 'braces':
      return (
        <g>
          <rect x={-15} y={-12} width={30} height={24} rx={6} fill={W} {...s} />
          <text y={5.5} textAnchor="middle" fontSize={15} fontWeight={800} fill={N} fontFamily="ui-monospace, Menlo, monospace">{'{ }'}</text>
        </g>
      );
    case 'gear':
      return (
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={-3} y={-15} width={6} height={7} rx={1.2} fill={W} {...s} strokeWidth={2} transform={`rotate(${i * 45})`} />
          ))}
          <circle r={10} fill={W} {...s} />
          <circle r={4} fill={accent} {...s} strokeWidth={2} />
        </g>
      );
    case 'checklist':
      return (
        <g>
          <rect x={-12} y={-14} width={24} height={29} rx={3.5} fill={W} {...s} />
          <rect x={-5} y={-17} width={10} height={6} rx={2} fill={Y} {...s} strokeWidth={2} />
          <path className="m-check" d="M-7 -4 L-4 -1 L2 -7" fill="none" stroke={G} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" pathLength={20} />
          <path className="m-check m-check-2" d="M-7 7 L-4 10 L2 4" fill="none" stroke={G} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" pathLength={20} />
          <line x1={5} y1={-3} x2={8} y2={-3} {...s} strokeWidth={2} />
          <line x1={5} y1={8} x2={8} y2={8} {...s} strokeWidth={2} />
        </g>
      );
    case 'gamepad':
      return (
        <g>
          <rect x={-16} y={-9} width={32} height={18} rx={9} fill={W} {...s} />
          <path d="M-9 -4 V4 M-13 0 H-5" {...s} />
          <circle className="m-blink" cx={7} cy={-2} r={2.3} fill={R} />
          <circle className="m-blink m-blink-2" cx={11} cy={2.5} r={2.3} fill={accent} />
        </g>
      );
    case 'clapper':
      return (
        <g>
          <rect x={-13} y={-5} width={26} height={18} rx={2.5} fill={N} {...s} />
          <line x1={-8} y1={3} x2={8} y2={3} stroke={W} strokeWidth={2} strokeLinecap="round" />
          <g className="m-clap">
            <rect x={-13} y={-13} width={26} height={7} rx={1.5} fill={W} {...s} />
            <path d="M-7 -13 L-10 -6 M0 -13 L-3 -6 M7 -13 L4 -6" stroke={N} strokeWidth={2.2} strokeLinecap="round" />
          </g>
        </g>
      );
    case 'globe':
      return (
        <g>
          <circle r={13} fill={W} {...s} />
          <ellipse className="m-meridian" rx={5.5} ry={13} fill="none" {...s} strokeWidth={2} />
          <line x1={-13} y1={0} x2={13} y2={0} {...s} strokeWidth={2} />
          <path d="M-11 -6.5 H11 M-11 6.5 H11" {...s} strokeWidth={1.6} />
        </g>
      );
    case 'bulb':
      return (
        <g>
          <g className="m-rays" stroke={Y} strokeWidth={2.5} strokeLinecap="round">
            <line x1={0} y1={-20} x2={0} y2={-17} />
            <line x1={-14} y1={-13} x2={-12} y2={-11} />
            <line x1={14} y1={-13} x2={12} y2={-11} />
          </g>
          <circle className="m-glow" cy={-4} r={10} fill={Y} {...s} />
          <rect x={-4.5} y={6} width={9} height={7} rx={2} fill={W} {...s} strokeWidth={2} />
        </g>
      );
    case 'magnifier':
      return (
        <g>
          <line x1={4} y1={4} x2={13} y2={13} stroke={N} strokeWidth={5} strokeLinecap="round" />
          <circle cx={-3} cy={-3} r={10} fill={W} fillOpacity={0.9} stroke={N} strokeWidth={3} />
          <path d="M-8 -5 A6 6 0 0 1 -4 -9" fill="none" stroke={accent} strokeWidth={2.2} strokeLinecap="round" />
        </g>
      );
    case 'mail':
      return (
        <g>
          <rect x={-14} y={-10} width={28} height={20} rx={3.5} fill={W} {...s} />
          <path d="M-13 -8 L0 2 L13 -8" fill="none" {...s} />
          <circle className="m-blink" cx={12} cy={-10} r={4} fill={R} {...s} strokeWidth={2} />
        </g>
      );
    case 'book':
      return (
        <g>
          <path d="M0 -8 C-6 -12 -12 -11 -15 -9 L-15 11 C-12 9 -6 8 0 12 C6 8 12 9 15 11 L15 -9 C12 -11 6 -12 0 -8 Z" fill={W} {...s} />
          <line x1={0} y1={-8} x2={0} y2={12} {...s} />
          <path d="M-11 -4 H-4 M-11 1 H-4 M4 -4 H11" {...s} strokeWidth={1.8} stroke={accent} />
        </g>
      );
    case 'bowl':
      return (
        <g>
          <g className="m-steam" fill="none" stroke={N} strokeWidth={2} strokeLinecap="round" opacity={0.7}>
            <path d="M-5 -4 q-3 -4 0 -8 q3 -4 0 -8" />
            <path className="m-steam-2" d="M4 -4 q-3 -4 0 -8 q3 -4 0 -8" />
          </g>
          <path d="M-15 0 H15 C15 9 8 15 0 15 C-8 15 -15 9 -15 0 Z" fill={W} {...s} />
          <path d="M-9 4 H9" stroke={accent} strokeWidth={2.4} strokeLinecap="round" />
        </g>
      );
    case 'language':
    case 'prompt':
      return (
        <g>
          <path d="M-15 -11 Q-15 -14 -12 -14 H12 Q15 -14 15 -11 V5 Q15 8 12 8 H-2 L-9 14 L-8 8 H-12 Q-15 8 -15 5 Z" fill={W} {...s} />
          {kind === 'language' ? (
            <text y={1} textAnchor="middle" fontSize={13} fontWeight={800} fill={N}>あ</text>
          ) : (
            <g fill={N}>
              <circle className="m-dot" cx={-6} cy={-3} r={2.2} />
              <circle className="m-dot m-dot-2" cx={0} cy={-3} r={2.2} />
              <circle className="m-dot m-dot-3" cx={6} cy={-3} r={2.2} />
            </g>
          )}
        </g>
      );
    case 'slides':
      return (
        <g>
          <path d="M-8 8 L-12 17 M8 8 L12 17" {...s} />
          <rect x={-15} y={-13} width={30} height={21} rx={2.5} fill={W} {...s} />
          <rect className="m-bar" x={-10} y={-3} width={5} height={7} rx={1} fill={accent} />
          <rect className="m-bar m-bar-2" x={-2.5} y={-7} width={5} height={11} rx={1} fill={Y} />
          <rect className="m-bar m-bar-3" x={5} y={-5} width={5} height={9} rx={1} fill={accent} />
        </g>
      );
    case 'clock':
      return (
        <g>
          <circle r={13} fill={W} {...s} />
          <line className="m-hand-long" x1={0} y1={0} x2={0} y2={-9} {...s} />
          <line className="m-hand-short" x1={0} y1={0} x2={6} y2={0} {...s} />
          <circle r={1.8} fill={N} />
        </g>
      );
    default:
      return null;
  }
}

interface MascotProps {
  /** Category name, or a view such as "Favorites", "Recently Used" or "All". */
  category?: string;
  size?: number;
  play?: 'always' | 'hover' | 'never';
  className?: string;
  /** Override the body colour. */
  color?: string;
  title?: string;
}

// Which drawn character (public/mascots/<slug>.webp) stands in for each animal key.
const FRAME_SLUG: Partial<Record<AnimalKey, string>> = {
  fox: 'design', robot: 'ai', axolotl: 'ai', chameleon: 'ui', cat: 'frontend', octopus: 'backend', mouse: 'backend',
  whale: 'container', penguin: 'devops', beaver: 'devops', rabbit: 'deploy', giraffe: 'seo', elephant: 'data',
  bee: 'automation', bear: 'productivity', dragon: 'unreal', frog: 'games', raccoon: 'movies', turtle: 'domain',
  spider: 'inspired', owl: 'research', dog: 'seo', dove: 'email', panda: 'food', maneki: 'japanese', parrot: 'prompt',
  koala: 'stationery', squirrel: 'stationery', monkey: 'animation', unicorn: 'new', hedgehog: 'dev',
  dot: 'all',
};

export function Mascot({ category = 'All', size = 64, play = 'hover', className, color, title }: MascotProps) {
  const { animal, prop } = mascotFor(category);
  const slug = FRAME_SLUG[animal];
  if (slug && hasFrameMascot(slug)) {
    let seed = 0;
    for (let i = 0; i < category.length; i++) seed = (seed * 31 + category.charCodeAt(i)) >>> 0;
    return <FrameMascot slug={slug} size={size} play={play} crop={size < 36} seed={seed} className={className} title={title} />;
  }
  const accent = color || (animal === 'dot' && prop === 'wave' ? '#00A8E8' : categoryColor(category).bg);
  const tiny = size < 36;
  // Spread blinks out so a page full of mascots doesn't blink in sync.
  let h = 0;
  for (let i = 0; i < category.length; i++) h = (h * 31 + category.charCodeAt(i)) >>> 0;
  const holding = prop !== 'wave' && prop !== 'none';

  return (
    <svg
      viewBox={tiny ? '4 12 108 100' : '0 0 120 120'}
      width={size}
      height={size}
      className={cn('mascot shrink-0 overflow-visible', className)}
      data-play={play}
      data-tiny={tiny || undefined}
      data-animal={animal}
      style={{ ['--blink-delay' as string]: `-${(h % 40) / 10}s` }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {!tiny && <ellipse className="m-shadow" cx={52} cy={113} rx={22} ry={3.5} fill={N} opacity={0.16} />}
      <g className="m-char">
        <g className="m-body">{ANIMALS[animal]({ tiny, accent, wave: prop === 'wave' })}</g>
        {holding && (
          <g transform="translate(93 78)">
            <g className="m-prop" data-anim={MOTION[prop]}>
              <Prop kind={prop} accent={accent} />
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

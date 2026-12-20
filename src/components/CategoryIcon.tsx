import type { LucideIcon } from 'lucide-react';
import {
  Activity, AppWindow, BookOpen, Bot, Box, Braces, BrainCircuit, Clapperboard, Code2, Container, Database,
  Folder, Gamepad2, Globe, Hammer, Infinity as InfinityIcon, Languages, LayoutGrid, Lightbulb, ListChecks, Mail,
  MessageSquareText, Orbit, Palette, PenTool, Presentation, Rocket, SearchCheck, Server, Sparkles, Star,
  UtensilsCrossed, Workflow, Cpu, Layers, PencilLine,
} from 'lucide-react';
import { Mascot } from '@/components/Mascot';
import { cn } from '@/lib/utils';

/** How the icon moves: on hover of a `.ci-host` parent, or all the time with `loop`. */
type Motion = 'wiggle' | 'spin' | 'bob' | 'pulse' | 'twinkle' | 'tilt' | 'pop' | 'rise' | 'swing' | 'blink';

// First match wins, so specific words come before general ones.
const RULES: Array<[RegExp, LucideIcon, Motion]> = [
  [/prompt2code|code gen/i, Code2, 'pop'],
  [/prompt/i, MessageSquareText, 'bob'],
  [/model hub/i, Layers, 'bob'],
  [/model dev|ai dev|machine|ml\b/i, BrainCircuit, 'pulse'],
  [/\bai\b|ai tools|gpt|llm/i, Sparkles, 'twinkle'],
  [/ui design|design/i, PenTool, 'wiggle'],
  [/ui framework|component|ui kit/i, LayoutGrid, 'pop'],
  [/animation/i, Orbit, 'spin'],
  [/frontend|front-end|web app/i, AppWindow, 'bob'],
  [/backend|server/i, Server, 'pulse'],
  [/container|docker/i, Container, 'bob'],
  [/devops|ci\/cd/i, InfinityIcon, 'pulse'],
  [/deploy|hosting/i, Rocket, 'rise'],
  [/build/i, Hammer, 'swing'],
  [/monitor|analytic/i, Activity, 'blink'],
  [/data/i, Database, 'pulse'],
  [/\bapi\b/i, Braces, 'pop'],
  [/automation|workflow/i, Workflow, 'pulse'],
  [/productivity|task|todo/i, ListChecks, 'pop'],
  [/unreal|3d/i, Box, 'tilt'],
  [/game/i, Gamepad2, 'wiggle'],
  [/movie|film|video/i, Clapperboard, 'swing'],
  [/domain/i, Globe, 'spin'],
  [/web inspired|inspir/i, Lightbulb, 'blink'],
  [/seo|search/i, SearchCheck, 'bob'],
  [/email|mail/i, Mail, 'rise'],
  [/research|learn|docs/i, BookOpen, 'bob'],
  [/food|recipe/i, UtensilsCrossed, 'wiggle'],
  [/japanese|language|translat/i, Languages, 'pulse'],
  [/ppt|slide|present/i, Presentation, 'pop'],
  [/stationar|writing/i, PencilLine, 'wiggle'],
  [/development|dev\b|code/i, Cpu, 'pulse'],
  [/color|palette/i, Palette, 'spin'],
  [/bot|agent/i, Bot, 'bob'],
  [/new/i, Star, 'spin'],
];

export const categoryIconFor = (name: string): { Icon: LucideIcon; motion: Motion } => {
  for (const [re, Icon, motion] of RULES) if (re.test(name)) return { Icon, motion };
  return { Icon: Folder, motion: 'bob' };
};

interface CategoryIconProps {
  name: string;
  /** Pixel size of the glyph. */
  size?: number;
  /** Draw a coloured tile behind the glyph, using the category's colour. */
  tile?: boolean;
  /** Keep moving instead of only on hover. */
  loop?: boolean;
  /** Draw the strokes in when it first appears. */
  draw?: boolean;
  className?: string;
}

/** Animated outline icon for a category. Motion stops when the user prefers reduced motion. */
export function CategoryIcon({ name, size = 18, tile = false, loop = false, draw = true, className }: CategoryIconProps) {
  const { Icon, motion } = categoryIconFor(name);
  const glyph = (
    <span
      className={cn('ci inline-grid place-items-center', !tile && className)}
      data-motion={motion}
      data-loop={loop || undefined}
      data-draw={draw || undefined}
      aria-hidden="true"
    >
      <Icon width={size} height={size} strokeWidth={1.9} />
    </span>
  );
  if (!tile) return glyph;
  // Tiles show the mascot for the category instead of a plain glyph.
  return <Mascot category={name} size={size * 2} play={loop ? 'always' : 'hover'} className={className} />;
}

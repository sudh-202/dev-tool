import { Logo } from '@/components/Logo';
import { FRAME_RATIO } from '@/components/mascots/frames';

// Development-only: the 1200x630 picture shown when a link to the site is shared.
// Rendered here and saved to public/og-image.png by a screenshot.

/** One still frame of a mascot strip (0 idle … 5 wink), sized by height, feet at the bottom. */
function Still({ slug, height, frame = 0 }: { slug: string; height: number; frame?: number }) {
  const ratio = FRAME_RATIO[slug] ?? 1;
  return (
    <span
      aria-hidden="true"
      className="block shrink-0"
      style={{
        width: height * ratio,
        height,
        backgroundImage: `url(/mascots/${slug}.webp)`,
        backgroundSize: '600% 100%',
        backgroundPosition: `${frame * 20}% 0`,
        backgroundRepeat: 'no-repeat',
      }}
    />
  );
}

// The team, left to right, standing on one floor line. Frame picks give each a different pose.
const TEAM: Array<[string, number]> = [
  ['design', 0],
  ['ai', 3],
  ['backend', 0],
  ['frontend', 5],
  ['research', 0],
];

const FLOOR = 548;

export default function ShareCard() {
  return (
    <div
      id="share-card"
      className="relative overflow-hidden"
      style={{ width: 1200, height: 630, background: '#00A8E8', color: '#0B1424' }}
    >
      {/* Text block */}
      <div className="absolute left-[64px] top-[52px] w-[820px]">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#0B1424]">
            <Logo size={30} showText={false} />
          </span>
          <span className="font-display text-[38px] leading-none">
            dev<span className="text-white">tools</span>
          </span>
        </div>
        <h1 className="mt-7 font-display text-[76px] leading-[1.02] tracking-[-0.01em]">
          Every dev tool you love,
          <br />
          in one tidy hub.
        </h1>
        <p className="mt-5 text-[26px] font-semibold leading-snug text-[#0B1424]/75">
          Hand-picked dev tools, AI skills and GitHub picks.
        </p>
      </div>

      {/* Floor */}
      <div className="absolute inset-x-0 bottom-0 bg-[#0B1424]" style={{ top: FLOOR }}>
        <span className="absolute left-[64px] top-1/2 -translate-y-1/2 text-[26px] font-bold text-white">
          allinonedevtools.vercel.app
        </span>
        <span className="absolute right-[64px] top-1/2 -translate-y-1/2 text-[22px] font-semibold text-[#A9E2FF]">
          Free to browse
        </span>
      </div>

      {/* The team on the floor line, with the toolbox as host */}
      <div className="absolute left-[56px] flex items-end gap-[18px]" style={{ bottom: 630 - FLOOR - 8 }}>
        {TEAM.map(([slug, frame]) => (
          <Still key={slug} slug={slug} height={132} frame={frame} />
        ))}
      </div>
      <div className="absolute right-[44px]" style={{ bottom: 630 - FLOOR - 10 }}>
        <Still slug="all" height={272} frame={4} />
      </div>
    </div>
  );
}

import type { ReactNode } from 'react';

/**
 * The DevTools mascot cast: one original, hand-drawn character per kind of category.
 * All share a 120x120 canvas, a head centred near (52, 60) and a free slot on the right
 * for the prop they hold. Parts with `m-tail`, `m-ear`, `m-wing`, `m-leg` classes move
 * (see index.css); `m-eyes` blinks.
 */

export const N = '#0B1424';
const o = { stroke: N, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const t = { ...o, strokeWidth: 2 };

export type AnimalKey =
  | 'dot' | 'fox' | 'chameleon' | 'robot' | 'axolotl' | 'bear' | 'cat' | 'octopus' | 'penguin' | 'whale'
  | 'rabbit' | 'beaver' | 'giraffe' | 'elephant' | 'dog' | 'turtle' | 'dragon' | 'raccoon' | 'monkey'
  | 'panda' | 'parrot' | 'maneki' | 'bee' | 'dove' | 'unicorn' | 'frog' | 'squirrel' | 'spider'
  | 'koala' | 'hedgehog' | 'mouse' | 'owl';

interface Ctx { tiny: boolean; accent: string; wave: boolean }

// ---- shared parts ----
const Head = ({ fill, rx = 27, ry = 26, cy = 60 }: { fill: string; rx?: number; ry?: number; cy?: number }) => (
  <ellipse cx={52} cy={cy} rx={rx} ry={ry} fill={fill} {...o} />
);
const Body = ({ fill, belly }: { fill: string; belly?: string }) => (
  <>
    <ellipse cx={52} cy={95} rx={16} ry={13} fill={fill} {...o} />
    {belly && <ellipse cx={52} cy={98} rx={9.5} ry={8} fill={belly} />}
  </>
);
const Arms = ({ fill, wave }: { fill: string; wave?: boolean }) => (
  <>
    {wave ? (
      <g className="m-arm-wave m-o-br"><ellipse cx={31} cy={82} rx={4.6} ry={8} fill={fill} {...o} transform="rotate(-20 31 82)" /></g>
    ) : (
      <ellipse cx={34} cy={90} rx={7} ry={4.4} fill={fill} {...o} transform="rotate(-28 34 90)" />
    )}
    <ellipse cx={71} cy={88} rx={7.5} ry={4.4} fill={fill} {...o} transform="rotate(-24 71 88)" />
  </>
);
const Feet = ({ fill }: { fill: string }) => (
  <>
    <ellipse cx={43} cy={107} rx={7.5} ry={3.8} fill={fill} {...o} />
    <ellipse cx={61} cy={107} rx={7.5} ry={3.8} fill={fill} {...o} />
  </>
);
const Eyes = ({ y = 60, dx = 10, s = 1, cx = 52, white = false }: { y?: number; dx?: number; s?: number; cx?: number; white?: boolean }) => (
  <g className="m-eyes">
    {[-1, 1].map((k) => (
      <g key={k}>
        {white && <ellipse cx={cx + k * dx} cy={y} rx={5 * s} ry={5.8 * s} fill="#fff" />}
        <ellipse cx={cx + k * dx} cy={y} rx={3.4 * s} ry={4.4 * s} fill={N} />
        <circle cx={cx + k * dx + 1.2 * s} cy={y - 1.7 * s} r={1.2 * s} fill="#fff" />
      </g>
    ))}
  </g>
);
const Blush = ({ y = 68, dx = 18, cx = 52 }: { y?: number; dx?: number; cx?: number }) => (
  <>
    <ellipse cx={cx - dx} cy={y} rx={4} ry={2.4} fill="#FF7A9A" opacity={0.5} />
    <ellipse cx={cx + dx} cy={y} rx={4} ry={2.4} fill="#FF7A9A" opacity={0.5} />
  </>
);
const Nose = ({ y = 66, fill = N, rx = 2.6, ry = 2 }: { y?: number; fill?: string; rx?: number; ry?: number }) => (
  <ellipse cx={52} cy={y} rx={rx} ry={ry} fill={fill} />
);
const Smile = ({ y = 69, cx = 52 }: { y?: number; cx?: number }) => (
  <path d={`M${cx - 4} ${y} q2 3 4 0 q2 3 4 0`} fill="none" {...t} />
);
/** An outlined stroke: tails, tentacles, legs, antennae. */
const Tube = ({ d, fill, w = 6, cls }: { d: string; fill: string; w?: number; cls?: string }) => (
  <g className={cls}>
    <path d={d} fill="none" stroke={N} strokeWidth={w + 5} strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);
/** Draws its children on the left, then mirrored on the right. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="translate(104 0) scale(-1 1)">{children}</g>
  </>
);
const Whiskers = ({ y = 67 }: { y?: number }) => (
  <Both><path d={`M31 ${y} H23 M31 ${y + 4} L24 ${y + 6}`} fill="none" stroke={N} strokeWidth={1.5} strokeLinecap="round" /></Both>
);

const hedgehogSpikes = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = ((150 + (i * 240) / 18) * Math.PI) / 180;
    const r = i % 2 ? 39 : 29;
    pts.push(`${(52 + r * Math.cos(a)).toFixed(1)},${(64 + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
})();

export const ANIMALS: Record<AnimalKey, (c: Ctx) => ReactNode> = {
  // The original blob, in the category's colour. Used for the general views.
  dot: ({ accent, wave }) => (
    <>
      <path d="M52 36 L56 24" {...o} />
      <circle className="m-antenna" cx={57} cy={21} r={4.5} fill="#FFD166" {...o} />
      <Feet fill={N} />
      <Arms fill={accent} wave={wave} />
      <circle cx={52} cy={68} r={31} fill={accent} {...o} />
      <ellipse cx={52} cy={82} rx={17} ry={10} fill="#fff" opacity={0.22} />
      <path d="M33 54 A24 24 0 0 1 46 42" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.45} />
      <Eyes y={66} white />
      <Blush y={76} />
      <path d="M46 77 Q52 83 58 77" fill="none" {...o} />
    </>
  ),

  fox: () => (
    <>
      <g className="m-tail m-o-br">
        <path d="M40 102 C20 106 6 92 11 76 C13 69 20 69 22 76 C24 86 32 90 40 90 Z" fill="#F58A3C" {...o} />
        <path d="M11.5 80 C11 72 19 69 22 76 C22.6 79 23.5 82 25 84 C19 86 14 85 11.5 80 Z" fill="#fff" {...t} />
      </g>
      <Both>
        <g className="m-ear m-o-b">
          <path d="M30 44 L26 16 L47 33 Z" fill="#F58A3C" {...o} />
          <path d="M32 38 L30 24 L41 33 Z" fill="#3B2A20" />
        </g>
      </Both>
      <Body fill="#F58A3C" belly="#fff" />
      <Arms fill="#F58A3C" />
      <Feet fill="#3B2A20" />
      <Head fill="#F58A3C" />
      <path d="M27 65 Q40 61 52 73 Q64 61 77 65 Q74 84 52 85 Q30 84 27 65 Z" fill="#fff" />
      <Eyes y={58} />
      <Nose y={71} rx={3} />
      <Smile y={74} />
      <Blush y={69} dx={17} />
    </>
  ),

  chameleon: () => (
    <>
      <Tube cls="m-tail m-o-br" fill="#5DBB63" w={6} d="M38 100 C20 104 10 92 18 84 C24 78 33 84 29 90 C27 93 23 91 24 88" />
      <path d="M32 44 Q52 4 72 44 Z" fill="#3E9B4F" {...o} />
      <Body fill="#6CCB5F" belly="#E2F7C9" />
      <Arms fill="#6CCB5F" />
      <Feet fill="#3E9B4F" />
      <Head fill="#6CCB5F" />
      <circle cx={45} cy={41} r={3} fill="#FFD23F" />
      <circle cx={58} cy={39} r={2.5} fill="#38BDF8" />
      <circle cx={52} cy={46} r={2} fill="#FF7A9A" />
      <circle cx={40} cy={58} r={9} fill="#B9EBA0" {...t} />
      <circle cx={64} cy={58} r={9} fill="#B9EBA0" {...t} />
      <g className="m-eyes">
        <circle cx={41.5} cy={58} r={3.4} fill={N} />
        <circle cx={62.5} cy={58} r={3.4} fill={N} />
        <circle cx={42.6} cy={56.6} r={1.1} fill="#fff" />
        <circle cx={63.6} cy={56.6} r={1.1} fill="#fff" />
      </g>
      <path d="M40 73 Q52 80 64 73" fill="none" {...t} />
      <Blush y={70} dx={20} />
    </>
  ),

  robot: () => (
    <>
      <path d="M52 34 V22" {...o} />
      <circle className="m-blink" cx={52} cy={19} r={4.5} fill="#FF7A45" {...o} />
      <Both><rect x={19} y={52} width={7} height={13} rx={2.5} fill="#8FA6BF" {...o} /></Both>
      <rect x={37} y={82} width={30} height={24} rx={8} fill="#DCE8F5" {...o} />
      <circle className="m-blink m-blink-2" cx={52} cy={94} r={3.5} fill="#FF7A45" {...t} />
      <Arms fill="#8FA6BF" />
      <Feet fill="#8FA6BF" />
      <rect x={25} y={34} width={54} height={48} rx={14} fill="#DCE8F5" {...o} />
      <rect x={32} y={45} width={40} height={21} rx={10.5} fill={N} />
      <g className="m-eyes">
        <circle cx={43} cy={55.5} r={4.4} fill="#5EEAD4" />
        <circle cx={61} cy={55.5} r={4.4} fill="#5EEAD4" />
      </g>
      <path d="M45 73 H59 M49 71 V75 M52 71 V75 M55 71 V75" fill="none" {...t} />
      <Blush y={71} dx={19} />
    </>
  ),

  axolotl: () => (
    <>
      <Both>
        <g className="m-ear m-o-r">
          <Tube fill="#F0569A" w={5} d="M27 50 L13 41" />
          <Tube fill="#F0569A" w={5} d="M25 60 L9 60" />
          <Tube fill="#F0569A" w={5} d="M27 69 L13 78" />
        </g>
      </Both>
      <path className="m-tail m-o-br" d="M40 100 C28 104 20 98 18 90 C26 92 32 90 38 90 Z" fill="#FF8DB8" {...o} />
      <Body fill="#FFB3CF" belly="#FFE1EC" />
      <Arms fill="#FFB3CF" />
      <Feet fill="#FF8DB8" />
      <Head fill="#FFB3CF" rx={29} ry={23} />
      <Eyes y={57} dx={14} s={0.9} />
      <path d="M41 66 Q52 76 63 66" fill="none" {...t} />
      <Blush y={66} dx={22} />
    </>
  ),

  bear: () => (
    <>
      <Both>
        <circle cx={31} cy={38} r={9.5} fill="#A9713F" {...o} />
        <circle cx={31} cy={38} r={4.5} fill="#E7C29A" />
      </Both>
      <Body fill="#A9713F" belly="#E7C29A" />
      <Arms fill="#A9713F" />
      <Feet fill="#7D5230" />
      <Head fill="#A9713F" />
      <ellipse cx={52} cy={70} rx={11.5} ry={8.5} fill="#E7C29A" />
      <Eyes y={58} />
      <Nose y={66} rx={3.4} ry={2.5} />
      <Smile y={70} />
      <Blush y={67} dx={19} />
    </>
  ),

  cat: () => (
    <>
      <Tube cls="m-tail m-o-b" fill="#8E9BB3" w={5} d="M36 102 C18 104 12 90 20 82" />
      <Both>
        <g className="m-ear m-o-b">
          <path d="M29 44 L27 17 L46 33 Z" fill="#8E9BB3" {...o} />
          <path d="M31.5 38 L30.5 25 L40 33 Z" fill="#FFC2D1" />
        </g>
      </Both>
      <Body fill="#8E9BB3" belly="#fff" />
      <Arms fill="#8E9BB3" />
      <Feet fill="#fff" />
      <Head fill="#8E9BB3" />
      <path d="M52 35 V42 M45 37 L46.5 43 M59 37 L57.5 43" fill="none" stroke="#5E6B85" strokeWidth={2.4} strokeLinecap="round" />
      <ellipse cx={52} cy={70} rx={9.5} ry={6.5} fill="#fff" />
      <Eyes y={58} />
      <Nose y={66} fill="#FF7A9A" />
      <Smile y={69} />
      <Whiskers />
    </>
  ),

  octopus: () => (
    <>
      {[
        'M32 74 C24 86 14 84 12 95', 'M40 80 C36 94 26 96 27 107', 'M48 82 C48 96 43 102 45 111',
        'M56 82 C56 96 61 102 59 111', 'M64 80 C68 94 78 96 77 107', 'M72 74 C80 84 86 82 88 90',
      ].map((d, i) => <Tube key={d} cls={`m-leg ${i % 2 ? 'm-leg-2' : ''} m-o-t`} fill="#9B6BF2" w={7} d={d} />)}
      <Head fill="#9B6BF2" rx={28} ry={27} cy={56} />
      <circle cx={38} cy={38} r={3.2} fill="#C2A6FF" />
      <circle cx={60} cy={34} r={2.4} fill="#C2A6FF" />
      <circle cx={68} cy={42} r={1.8} fill="#C2A6FF" />
      <Eyes y={58} white />
      <Smile y={68} />
      <Blush y={66} />
    </>
  ),

  penguin: () => (
    <>
      <ellipse cx={52} cy={94} rx={17} ry={14} fill="#2F3E5C" {...o} />
      <ellipse cx={52} cy={97} rx={10.5} ry={9.5} fill="#fff" />
      <g className="m-wing m-o-t"><ellipse cx={33} cy={90} rx={4.6} ry={9} fill="#2F3E5C" {...o} transform="rotate(18 33 90)" /></g>
      <ellipse cx={71} cy={88} rx={7.5} ry={4.4} fill="#2F3E5C" {...o} transform="rotate(-24 71 88)" />
      <Feet fill="#FF9F1C" />
      <Head fill="#2F3E5C" />
      <ellipse cx={43} cy={61} rx={11} ry={12.5} fill="#fff" />
      <ellipse cx={61} cy={61} rx={11} ry={12.5} fill="#fff" />
      <ellipse cx={52} cy={71} rx={15} ry={10} fill="#fff" />
      <Eyes y={59} dx={9} />
      <path d="M47 66 H57 L52 73 Z" fill="#FF9F1C" {...t} />
      <Blush y={70} dx={16} />
    </>
  ),

  whale: () => (
    <>
      <g className="m-spout">
        <path d="M56 44 C56 34 50 30 45 33 M56 44 C56 34 62 30 67 33" fill="none" stroke="#7CC4FF" strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={56} cy={27} r={2.2} fill="#7CC4FF" />
      </g>
      <path className="m-tail m-o-r" d="M26 80 C14 78 10 68 12 58 C6 60 2 56 4 50 C12 50 16 54 17 60 C18 54 22 50 28 52 C26 60 26 70 30 78 Z" fill="#4A90E2" {...o} />
      <path d="M22 76 C22 54 42 44 62 46 C80 48 91 60 91 76 C91 92 72 104 52 104 C34 104 22 94 22 76 Z" fill="#4A90E2" {...o} />
      <path d="M26 86 C40 94 70 94 88 84 C84 96 68 102.5 52 102.5 C38 102.5 29 96 26 86 Z" fill="#D6EBFF" />
      <path d="M30 66 Q34 58 42 54" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.4} />
      <Eyes y={72} cx={64} dx={12} />
      <path d="M58 81 Q64 86 70 81" fill="none" {...t} />
      <Blush y={79} cx={64} dx={19} />
    </>
  ),

  rabbit: () => (
    <>
      <Both>
        <g className="m-ear m-o-b">
          <ellipse cx={42} cy={25} rx={7} ry={18} fill="#FBF7F2" {...o} transform="rotate(-10 42 25)" />
          <ellipse cx={42} cy={26} rx={3.2} ry={12} fill="#FFC2D1" transform="rotate(-10 42 26)" />
        </g>
      </Both>
      <circle cx={34} cy={100} r={5.5} fill="#fff" {...o} />
      <Body fill="#FBF7F2" belly="#fff" />
      <Arms fill="#FBF7F2" />
      <Feet fill="#FBF7F2" />
      <Head fill="#FBF7F2" />
      <Eyes y={59} />
      <Nose y={66} fill="#FF7A9A" />
      <Smile y={69} />
      <rect x={49.5} y={71.5} width={5} height={4.5} rx={1} fill="#fff" {...t} strokeWidth={1.6} />
      <Blush />
    </>
  ),

  beaver: () => (
    <>
      <g className="m-tail m-o-r">
        <ellipse cx={27} cy={101} rx={15} ry={8} fill="#5A3A1E" {...o} transform="rotate(-18 27 101)" />
        <path d="M18 100 L30 108 M24 96 L36 104 M16 106 L24 110" fill="none" stroke="#3B2512" strokeWidth={1.6} strokeLinecap="round" />
      </g>
      <Both><circle cx={32} cy={40} r={6.5} fill="#9A6A3A" {...o} /></Both>
      <Body fill="#9A6A3A" belly="#E7C29A" />
      <Arms fill="#9A6A3A" />
      <Feet fill="#5A3A1E" />
      <Head fill="#9A6A3A" />
      <ellipse cx={52} cy={70} rx={12.5} ry={9} fill="#E7C29A" />
      <Eyes y={57} />
      <Nose y={64.5} rx={4} ry={2.8} />
      <rect x={47.5} y={69} width={9} height={8} rx={1.5} fill="#fff" {...t} />
      <path d="M52 69 V77" {...t} strokeWidth={1.5} />
      <Blush y={66} dx={20} />
    </>
  ),

  giraffe: () => (
    <>
      <Both>
        <path d="M43 38 L41 24" {...o} strokeWidth={5} stroke={N} />
        <path d="M43 38 L41 24" stroke="#F7C948" strokeWidth={2.2} strokeLinecap="round" />
        <circle cx={41} cy={22} r={3.8} fill="#B5651D" {...t} />
        <g className="m-ear m-o-r"><ellipse cx={25} cy={48} rx={8.5} ry={4.6} fill="#F7C948" {...o} transform="rotate(-22 25 48)" /></g>
      </Both>
      <Body fill="#F7C948" />
      <circle cx={45} cy={96} r={3.2} fill="#C07A2B" />
      <circle cx={58} cy={100} r={2.6} fill="#C07A2B" />
      <circle cx={57} cy={91} r={2} fill="#C07A2B" />
      <Arms fill="#F7C948" />
      <Feet fill="#8A5A2B" />
      <Head fill="#F7C948" rx={25} />
      <circle cx={37} cy={44} r={4} fill="#C07A2B" />
      <circle cx={65} cy={42} r={3.4} fill="#C07A2B" />
      <circle cx={52} cy={39} r={2.8} fill="#C07A2B" />
      <ellipse cx={52} cy={72} rx={13.5} ry={9.5} fill="#FBE3A1" />
      <Eyes y={57} />
      <circle cx={48} cy={69} r={1.4} fill={N} />
      <circle cx={56} cy={69} r={1.4} fill={N} />
      <Smile y={73} />
      <Blush y={64} dx={20} />
    </>
  ),

  elephant: () => (
    <>
      <Both>
        <g className="m-ear m-o-r">
          <ellipse cx={24} cy={58} rx={16} ry={20} fill="#9DB4CE" {...o} />
          <ellipse cx={25} cy={59} rx={9.5} ry={13.5} fill="#F4B8C5" />
        </g>
      </Both>
      <Body fill="#9DB4CE" belly="#C9D8E8" />
      <Arms fill="#9DB4CE" />
      <Feet fill="#7D95B0" />
      <Head fill="#9DB4CE" rx={24} ry={25} />
      <Eyes y={57} dx={11} />
      <Blush y={65} dx={17} />
      <Tube cls="m-tail m-o-t" fill="#9DB4CE" w={8} d="M52 64 C52 78 48 86 41 84" />
    </>
  ),

  dog: () => (
    <>
      <Tube cls="m-tail m-o-b" fill="#F0D2AE" w={5} d="M38 102 C24 102 20 94 22 86" />
      <Both>
        <path className="m-ear m-o-t" d="M31 41 C18 43 15 62 21 73 C28 73 33 62 33 50 Z" fill="#8B5A2B" {...o} />
      </Both>
      <Body fill="#F0D2AE" belly="#fff" />
      <Arms fill="#F0D2AE" />
      <Feet fill="#8B5A2B" />
      <Head fill="#F0D2AE" />
      <ellipse cx={42} cy={57} rx={9} ry={10} fill="#C98F5A" />
      <ellipse cx={52} cy={71} rx={12} ry={8.5} fill="#fff" />
      <Eyes y={58} />
      <Nose y={66} rx={4} ry={3} />
      <Smile y={70} />
      <path d="M49.5 73 h5 v3.5 a2.5 2.5 0 0 1 -5 0 Z" fill="#FF7A9A" {...t} strokeWidth={1.6} />
    </>
  ),

  turtle: () => (
    <>
      <ellipse cx={52} cy={92} rx={25} ry={18} fill="#5E8C4A" {...o} />
      <path d="M52 76 L62 84 L58 96 H46 L42 84 Z M52 76 V74 M62 84 L74 82 M58 96 L66 106 M46 96 L38 106 M42 84 L30 82" fill="none" stroke="#3F6B33" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <ellipse cx={30} cy={96} rx={7} ry={4.4} fill="#8FD17A" {...o} transform="rotate(-28 30 96)" />
      <ellipse cx={75} cy={90} rx={7.5} ry={4.4} fill="#8FD17A" {...o} transform="rotate(-24 75 90)" />
      <Feet fill="#8FD17A" />
      <Head fill="#8FD17A" rx={22} ry={21} cy={54} />
      <Eyes y={53} dx={9} />
      <path d="M47 62 Q52 67 57 62" fill="none" {...t} />
      <Blush y={60} dx={15} />
    </>
  ),

  dragon: () => (
    <>
      <Both>
        <path className="m-wing m-o-br" d="M32 86 C10 82 4 60 12 50 C15 60 21 60 23 67 C25 59 31 61 34 72 Z" fill="#2A8C85" {...o} />
      </Both>
      <Tube cls="m-tail m-o-r" fill="#3FB8AF" w={6} d="M40 102 C26 108 16 102 14 94" />
      <path d="M14 94 L8 90 L16 86 Z" fill="#FFD166" {...t} />
      <Both><path d="M36 39 L29 19 L45 32 Z" fill="#FFD166" {...o} /></Both>
      <Body fill="#3FB8AF" belly="#FFE08A" />
      <Arms fill="#3FB8AF" />
      <Feet fill="#2A8C85" />
      <Head fill="#3FB8AF" />
      <path d="M47 35 L52 26 L57 35 Z" fill="#FFD166" {...t} />
      <ellipse cx={52} cy={70} rx={13.5} ry={8.5} fill="#7ADBD2" />
      <Eyes y={57} />
      <circle cx={48} cy={67.5} r={1.4} fill={N} />
      <circle cx={56} cy={67.5} r={1.4} fill={N} />
      <Smile y={71} />
      <path d="M58.5 73.5 l2 3.5 l1.6 -3.2 Z" fill="#fff" {...t} strokeWidth={1.4} />
      <Blush y={65} dx={20} />
    </>
  ),

  raccoon: () => (
    <>
      <g className="m-tail m-o-br">
        <Tube fill="#A7B0BA" w={11} d="M38 100 C22 104 12 94 16 80" />
        <path d="M38 100 C22 104 12 94 16 80" fill="none" stroke="#3B4252" strokeWidth={11} strokeDasharray="5 8" strokeDashoffset={-4} />
      </g>
      <Both>
        <path d="M30 44 L28 22 L46 34 Z" fill="#A7B0BA" {...o} />
        <path d="M32 38 L31 28 L40 34 Z" fill="#3B4252" />
      </Both>
      <Body fill="#A7B0BA" belly="#fff" />
      <Arms fill="#3B4252" />
      <Feet fill="#3B4252" />
      <Head fill="#A7B0BA" />
      <Both><ellipse cx={41} cy={59} rx={10.5} ry={8} fill="#3B4252" transform="rotate(-14 41 59)" /></Both>
      <ellipse cx={52} cy={71} rx={10} ry={7.5} fill="#fff" />
      <Eyes y={59} white s={0.9} />
      <Nose y={67} rx={3} />
      <Smile y={70} />
    </>
  ),

  monkey: () => (
    <>
      <Tube cls="m-tail m-o-br" fill="#8A5A3C" w={5} d="M40 102 C24 106 12 98 17 88 C19 84 25 86 24 90" />
      <Both>
        <circle cx={25} cy={60} r={9.5} fill="#8A5A3C" {...o} />
        <circle cx={25} cy={60} r={5} fill="#F3CFA0" />
      </Both>
      <Body fill="#8A5A3C" belly="#F3CFA0" />
      <Arms fill="#8A5A3C" />
      <Feet fill="#6A432B" />
      <Head fill="#8A5A3C" />
      <circle cx={43} cy={58} r={11} fill="#F3CFA0" />
      <circle cx={61} cy={58} r={11} fill="#F3CFA0" />
      <ellipse cx={52} cy={70} rx={15} ry={11} fill="#F3CFA0" />
      <Eyes y={58} dx={9} />
      <circle cx={50} cy={67} r={1.2} fill={N} />
      <circle cx={54} cy={67} r={1.2} fill={N} />
      <path d="M44 72 Q52 79 60 72" fill="none" {...t} />
      <Blush y={68} dx={16} />
    </>
  ),

  panda: () => (
    <>
      <Both><circle cx={31} cy={38} r={9.5} fill="#1F2937" {...o} /></Both>
      <Body fill="#1F2937" belly="#fff" />
      <Arms fill="#1F2937" />
      <Feet fill="#1F2937" />
      <Head fill="#fff" />
      <Both><ellipse cx={41} cy={60} rx={7.5} ry={9.5} fill="#1F2937" transform="rotate(22 41 60)" /></Both>
      <Eyes y={60} dx={10.5} white s={0.8} />
      <Nose y={68} rx={3} />
      <Smile y={71} />
      <Blush y={72} dx={19} />
    </>
  ),

  parrot: () => (
    <>
      <path className="m-tail m-o-t" d="M40 100 L22 112 L30 100 L16 104 L30 92 Z" fill="#22C55E" {...o} />
      <ellipse cx={46} cy={32} rx={4} ry={8} fill="#FFD23F" {...t} transform="rotate(-20 46 32)" />
      <ellipse cx={58} cy={32} rx={4} ry={8} fill="#FFD23F" {...t} transform="rotate(20 58 32)" />
      <ellipse cx={52} cy={29} rx={4} ry={9} fill="#FF7A45" {...t} />
      <Body fill="#EF4444" belly="#FFD23F" />
      <g className="m-wing m-o-t"><ellipse cx={33} cy={91} rx={5} ry={9.5} fill="#3B82F6" {...o} transform="rotate(16 33 91)" /></g>
      <ellipse cx={71} cy={88} rx={7.5} ry={4.4} fill="#3B82F6" {...o} transform="rotate(-24 71 88)" />
      <Feet fill="#8FA6BF" />
      <Head fill="#EF4444" />
      <circle cx={41} cy={57} r={8.5} fill="#fff" />
      <circle cx={63} cy={57} r={8.5} fill="#fff" />
      <Eyes y={57} dx={11} s={0.85} />
      <path d="M45 64 Q52 59 59 64 Q60 76 52 81 Q51 75 45 72 Z" fill="#FFC93C" {...o} />
      <path d="M47 69 Q52 71 57 68" fill="none" {...t} strokeWidth={1.6} />
    </>
  ),

  // Lucky cat: white, red ears and collar, a gold bell and a beckoning paw.
  maneki: () => (
    <>
      <Both>
        <path d="M29 44 L27 18 L46 33 Z" fill="#fff" {...o} />
        <path d="M31.5 38 L30.5 26 L40 33 Z" fill="#EF4444" />
      </Both>
      <Body fill="#fff" />
      <g className="m-arm-wave m-o-b"><ellipse cx={29} cy={76} rx={5.5} ry={9.5} fill="#fff" {...o} transform="rotate(-12 29 76)" /></g>
      <ellipse cx={71} cy={88} rx={7.5} ry={4.4} fill="#fff" {...o} transform="rotate(-24 71 88)" />
      <Feet fill="#fff" />
      <Head fill="#fff" />
      <circle cx={38} cy={43} r={7} fill="#F5A04C" />
      <circle cx={67} cy={47} r={4.5} fill="#3B4252" />
      <path d="M37 61 q5 -6 10 0 M57 61 q5 -6 10 0" fill="none" {...o} />
      <Nose y={66} fill="#FF7A9A" />
      <Smile y={69} />
      <Whiskers />
      <Blush y={68} dx={17} />
      <path d="M36 82 Q52 91 68 82" fill="none" stroke="#EF4444" strokeWidth={5} strokeLinecap="round" />
      <circle className="m-antenna" cx={52} cy={89} r={4.5} fill="#FFD23F" {...t} />
    </>
  ),

  bee: () => (
    <>
      <Both>
        <g className="m-wing m-o-r"><ellipse cx={30} cy={80} rx={13} ry={8} fill="#CFEFFF" fillOpacity={0.9} {...o} transform="rotate(-30 30 80)" /></g>
        <path d="M44 37 Q41 25 35 22" fill="none" {...o} />
        <circle cx={34} cy={21} r={3.2} fill={N} />
      </Both>
      <path d="M48 106 L52 114 L56 106 Z" fill={N} />
      <Body fill="#FFD23F" />
      <path d="M37.5 91 Q52 96 66.5 91 M38 99.5 Q52 104.5 66 99.5" fill="none" stroke="#1F2937" strokeWidth={4.5} strokeLinecap="round" />
      <Arms fill="#1F2937" />
      <Head fill="#FFD23F" />
      <Eyes y={59} />
      <Smile y={68} />
      <Blush />
    </>
  ),

  dove: () => (
    <>
      <path className="m-tail m-o-r" d="M38 96 L16 106 L22 97 L12 95 L28 88 Z" fill="#E3ECF7" {...o} />
      <Body fill="#F7FAFF" />
      <path className="m-wing m-o-t" d="M40 87 C28 91 29 104 44 103 C51 101 50 91 40 87 Z" fill="#DCE8F5" {...o} />
      <ellipse cx={71} cy={88} rx={7.5} ry={4.4} fill="#DCE8F5" {...o} transform="rotate(-24 71 88)" />
      <Feet fill="#FF9F1C" />
      <Head fill="#F7FAFF" rx={25} ry={24} cy={58} />
      <path d="M47 30 Q52 22 57 30" fill="none" {...o} />
      <Eyes y={57} dx={10} />
      <path d="M47.5 63 H56.5 L52 70 Z" fill="#FF9F1C" {...t} />
      <Blush y={66} dx={17} />
    </>
  ),

  unicorn: () => (
    <>
      <Tube cls="m-tail m-o-br" fill="#B9A6FF" w={6} d="M38 100 C24 104 16 98 16 88" />
      <circle cx={28} cy={48} r={9} fill="#FF9ECF" {...o} />
      <circle cx={25} cy={63} r={9} fill="#B9A6FF" {...o} />
      <circle cx={29} cy={77} r={8} fill="#8FD3FF" {...o} />
      <Both><path d="M34 42 L31 25 L45 34 Z" fill="#FFFDF8" {...o} /></Both>
      <path d="M47 37 L52 10 L57 37 Z" fill="#FFD166" {...o} />
      <path d="M49.5 27 L55 24 M48.5 33 L56 29.5 M50.5 21 L53.5 19" fill="none" {...t} strokeWidth={1.6} />
      <Body fill="#FFFDF8" />
      <Arms fill="#FFFDF8" />
      <Feet fill="#B9A6FF" />
      <Head fill="#FFFDF8" />
      <circle cx={45} cy={38} r={7} fill="#FF9ECF" {...o} />
      <ellipse cx={52} cy={72} rx={13} ry={8.5} fill="#FFD9E6" />
      <Eyes y={58} />
      <circle cx={48} cy={70} r={1.3} fill={N} />
      <circle cx={56} cy={70} r={1.3} fill={N} />
      <Smile y={73} />
      <Blush y={65} dx={20} />
    </>
  ),

  frog: () => (
    <>
      <Both><circle cx={38} cy={38} r={10.5} fill="#6CCB5F" {...o} /></Both>
      <Body fill="#6CCB5F" belly="#D8F5C8" />
      <Arms fill="#6CCB5F" />
      <Feet fill="#4FA945" />
      <Head fill="#6CCB5F" rx={29} ry={22} cy={62} />
      <Both><circle cx={38} cy={38} r={6.8} fill="#fff" {...t} /></Both>
      <g className="m-eyes">
        <circle cx={39} cy={38.5} r={3.4} fill={N} />
        <circle cx={65} cy={38.5} r={3.4} fill={N} />
        <circle cx={40.2} cy={37} r={1.1} fill="#fff" />
        <circle cx={66.2} cy={37} r={1.1} fill="#fff" />
      </g>
      <circle cx={48} cy={59} r={1.3} fill={N} />
      <circle cx={56} cy={59} r={1.3} fill={N} />
      <path d="M33 67 Q52 81 71 67" fill="none" {...o} />
      <Blush y={70} dx={22} />
    </>
  ),

  squirrel: () => (
    <>
      <g className="m-tail m-o-br">
        <path d="M40 104 C14 106 2 86 10 66 C16 50 34 52 34 66 C34 73 27 73 27 66 C23 80 30 90 42 92 Z" fill="#C9713A" {...o} />
        <path d="M16 70 C14 84 22 96 34 99" fill="none" stroke="#F3C79B" strokeWidth={3.5} strokeLinecap="round" />
      </g>
      <Both>
        <path d="M32 42 L28 19 L45 32 Z" fill="#C9713A" {...o} />
      </Both>
      <Body fill="#D98545" belly="#FFF3E3" />
      <Arms fill="#D98545" />
      <Feet fill="#C9713A" />
      <Head fill="#D98545" />
      <ellipse cx={52} cy={71} rx={14.5} ry={9.5} fill="#FFF3E3" />
      <Eyes y={58} />
      <Nose y={66.5} rx={2.8} />
      <Smile y={69.5} />
      <rect x={50} y={72} width={4} height={4} rx={0.8} fill="#fff" {...t} strokeWidth={1.5} />
      <Blush y={68} dx={19} />
    </>
  ),

  spider: ({ tiny }) => (
    <>
      {!tiny && <path d="M52 2 V40" stroke={N} strokeWidth={1.6} strokeDasharray="1 4" strokeLinecap="round" />}
      <Both>
        {['M31 54 C19 46 12 50 8 60', 'M28 63 C16 60 9 66 7 76', 'M30 72 C18 74 13 82 13 92', 'M34 80 C26 86 24 95 26 104'].map((d, i) => (
          <Tube key={d} cls={`m-leg ${i % 2 ? 'm-leg-2' : ''} m-o-r`} fill="#5B4B8A" w={4} d={d} />
        ))}
      </Both>
      <Head fill="#7C68BE" rx={25} ry={25} cy={64} />
      <circle cx={44} cy={47} r={2.4} fill={N} />
      <circle cx={60} cy={47} r={2.4} fill={N} />
      <Eyes y={62} white />
      <Smile y={72} />
      <Blush y={71} dx={17} />
    </>
  ),

  koala: () => (
    <>
      <Both>
        <circle cx={26} cy={44} r={13.5} fill="#A8B0BC" {...o} />
        <circle cx={26} cy={45} r={7.5} fill="#F2F4F7" />
      </Both>
      <Body fill="#B4BCC8" belly="#F2F4F7" />
      <Arms fill="#B4BCC8" />
      <Feet fill="#8C95A3" />
      <Head fill="#B4BCC8" />
      <Eyes y={57} dx={12.5} />
      <ellipse cx={52} cy={66} rx={5.8} ry={7.8} fill="#2B3445" />
      <path d="M47 77 q5 3.5 10 0" fill="none" {...t} />
      <Blush y={68} dx={19} />
    </>
  ),

  hedgehog: () => (
    <>
      <polygon points={hedgehogSpikes} fill="#7A5230" {...o} />
      <Body fill="#F1D3B3" belly="#FFF3E3" />
      <Arms fill="#F1D3B3" />
      <Feet fill="#7A5230" />
      <Head fill="#F1D3B3" rx={23} ry={22} cy={64} />
      <Both><circle cx={34} cy={48} r={5} fill="#E8B98F" {...t} /></Both>
      <Eyes y={62} dx={9} />
      <Nose y={69} rx={3.2} ry={2.4} />
      <Smile y={72} />
      <Blush y={70} dx={16} />
    </>
  ),

  mouse: () => (
    <>
      <Tube cls="m-tail m-o-br" fill="#FFC2D1" w={3} d="M40 104 C22 110 12 100 20 92" />
      <Both>
        <g className="m-ear m-o-br">
          <circle cx={28} cy={40} r={14} fill="#C9CED6" {...o} />
          <circle cx={28} cy={40} r={8.5} fill="#FFC2D1" />
        </g>
      </Both>
      <Body fill="#D5DAE1" belly="#fff" />
      <Arms fill="#D5DAE1" />
      <Feet fill="#FFC2D1" />
      <Head fill="#D5DAE1" rx={25} ry={24} cy={61} />
      <Eyes y={59} />
      <Nose y={67} fill="#FF7A9A" rx={3} />
      <Smile y={70} />
      <Whiskers y={68} />
      <Blush y={69} dx={18} />
    </>
  ),

  owl: () => (
    <>
      <Both><path d="M32 42 L25 21 L45 33 Z" fill="#7A5230" {...o} /></Both>
      <Body fill="#9C6B43" belly="#FBE8C8" />
      <path d="M47 95 l2.5 2.5 l2.5 -2.5 M53 95 l2.5 2.5 l2.5 -2.5 M50 101 l2 2 l2 -2" fill="none" stroke="#9C6B43" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <g className="m-wing m-o-t"><ellipse cx={33} cy={91} rx={5} ry={9.5} fill="#7A5230" {...o} transform="rotate(16 33 91)" /></g>
      <ellipse cx={71} cy={88} rx={7.5} ry={4.4} fill="#7A5230" {...o} transform="rotate(-24 71 88)" />
      <Feet fill="#FFB703" />
      <Head fill="#9C6B43" />
      <Both><circle cx={40.5} cy={58} r={11.5} fill="#FBE8C8" {...t} /></Both>
      <Eyes y={58} dx={11.5} s={1.35} />
      <path d="M48.5 66 H55.5 L52 73 Z" fill="#FFB703" {...t} />
    </>
  ),
};

/** Animals handed out (by name hash) to categories that match no rule. */
export const SPARE_ANIMALS: AnimalKey[] = ['bear', 'cat', 'rabbit', 'koala', 'mouse', 'frog', 'dog', 'owl', 'penguin', 'squirrel'];

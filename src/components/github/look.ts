// How a pick looks: the project's real logo, a symbol for its job, or both. No "@/" imports, so tests can load this file.
import type { GithubRepoPick, PickCategory, PickRole } from '../../data/githubPicks';
import type { Glyph } from './glyphs.ts';

interface Sign {
  glyph: Glyph;
  /** Tile colour behind the white symbol. */
  color: string;
}

export const CATEGORY_SIGN: Record<PickCategory, Sign> = {
  webgames: { glyph: 'joystick', color: '#D9484C' },
  games: { glyph: 'game-controller', color: '#D9484C' },
  vfx: { glyph: 'magic-wand', color: '#8A4DBF' },
  sound: { glyph: 'headphones', color: '#2F7FE0' },
  vision: { glyph: 'crosshair-simple', color: '#14907F' },
  agents: { glyph: 'plugs-connected', color: '#3E5FD0' },
  training: { glyph: 'barbell', color: '#D9691A' },
  simulation: { glyph: 'planet', color: '#1787A8' },
  control: { glyph: 'path', color: '#6455C7' },
  hardware: { glyph: 'cpu', color: '#2F8F5B' },
  learning: { glyph: 'graduation-cap', color: '#977048' },
  design: { glyph: 'layout', color: '#D0457F' },
  cad: { glyph: 'compass-tool', color: '#27755A' },
  other: { glyph: 'package', color: '#646B78' },
};

export const ROLE_SIGN: Record<PickRole, Sign> = {
  graphics: { glyph: 'sparkle', color: '#D9484C' },
  engine: { glyph: 'cube', color: '#D9484C' },
  physics: { glyph: 'barbell', color: '#D9484C' },
  camera: { glyph: 'scan', color: '#D9484C' },
  ui: { glyph: 'layout', color: '#D9484C' },
  controls: { glyph: 'joystick', color: '#D9484C' },
  publish: { glyph: 'package', color: '#D9484C' },
  director: { glyph: 'game-controller', color: '#D9484C' },
  unity: { glyph: 'code', color: '#3E5FD0' },
  godot: { glyph: 'code', color: '#3E5FD0' },
  world: { glyph: 'mountains', color: '#2F8F5B' },
  artist3d: { glyph: 'cube', color: '#D9691A' },
  image3d: { glyph: 'image-square', color: '#1787A8' },
  rigging: { glyph: 'bone', color: '#8A4DBF' },
  animator: { glyph: 'person-simple-run', color: '#D9691A' },
  npc: { glyph: 'chats-circle', color: '#14907F' },
  voice: { glyph: 'microphone-stage', color: '#2F7FE0' },
  composer: { glyph: 'music-notes', color: '#6455C7' },
  sfx: { glyph: 'speaker-high', color: '#2F7FE0' },
  multiplayer: { glyph: 'users-three', color: '#D9484C' },
  playtest: { glyph: 'joystick', color: '#D0457F' },
  trailer: { glyph: 'film-strip', color: '#D9484C' },
  weapons: { glyph: 'crosshair', color: '#646B78' },
  enemy: { glyph: 'brain', color: '#8A4DBF' },
  map: { glyph: 'map-trifold', color: '#2F8F5B' },
  sky: { glyph: 'cloud-sun', color: '#2F7FE0' },
  explosions: { glyph: 'fire', color: '#D9691A' },
  tester: { glyph: 'bug', color: '#14907F' },
};

/** Files in public/github/logos: the projects' own logos, or the tool a project is made for. */
interface Mark {
  logo?: string;
  /** Replaces the symbol of the job or category. */
  glyph?: Glyph;
  /** The symbol is the large tile and the logo the small one: for add-ons and work by a larger maker. */
  symbolFirst?: boolean;
  /** The logo is a word, which a symbol over its corner would cover. */
  wordmark?: boolean;
  /** The picture says it all: no second tile. */
  alone?: boolean;
}

const add = (logo: string, glyph?: Glyph): Mark => ({ logo, glyph, symbolFirst: true });
const only = (logo: string): Mark => ({ logo, alone: true });

/** By "owner/repo" in lower case. A repo that is not here gets the symbol of its job or category. */
export const MARKS: Record<string, Mark> = {
  // Browser games
  'mrdoob/three.js': only('threejs.svg'),
  'babylonjs/babylon.js': only('babylonjs.webp'),
  'playcanvas/engine': only('playcanvas.webp'),
  'dimforge/rapier': only('rapier.webp'),
  'sparkjsdev/spark': only('spark.webp'),
  'killedbyapixel/littlejs': only('littlejs.webp'),
  'patriciogonzalezvivo/lygia': only('lygia.webp'),
  'paveldogreat/webgl-fluid-simulation': only('fluid.webp'),
  'mxgmn/wavefunctioncollapse': only('map-tiles.webp'),
  'dgreenheck/ez-tree': only('tree.webp'),
  'zyfou/proceduralterrains': only('terrain.webp'),
  '00vchannel/00gamedevs-vfx-library': only('explosion.webp'),
  'phoboslab/q1k3': only('shooter.webp'),
  'yomotsu/camera-controls': only('camera.webp'),
  'yoannmoinet/nipplejs': only('joystick.webp'),
  'dmotz/trystero': only('multiplayer.webp'),
  'richardtallent/vite-plugin-singlefile': { logo: 'vite.webp' },
  // Games
  'bndrwe/bob': { logo: 'bob.svg', wordmark: true },
  'donchitos/claude-code-game-studios': { logo: 'claude.svg' },
  'coplaydev/unity-mcp': { logo: 'unity.svg' },
  'ahujasid/mcp-for-blender': { logo: 'blender.svg' },
  'tugcantopaloglu/godot-mcp': { logo: 'godot.svg' },
  'princeton-vl/infinigen': add('blender.svg'),
  'microsoft/trellis.2': add('microsoft.svg'),
  'tencent-hunyuan/hy-motion-1.0': add('hunyuan.webp'),
  'undreamai/llmunity': add('unity.svg'),
  'ace-music/ace-step-1.5': { logo: 'acestep.webp' },
  'tencent-hunyuan/hunyuanvideo-foley': add('hunyuan.webp'),
  'mirrornetworking/mirror': { logo: 'mirror.webp' },
  'ramenvr/autopilot': { logo: 'aura.webp' },
  'heygen-com/hyperframes': { logo: 'heygen.webp' },
  'jeh3no/godot-simple-fps-weapon-system': add('godot.svg'),
  'limbonaut/limboai': add('godot.svg'),
  'tokisangames/terrain3d': add('godot.svg'),
  'tokisangames/sky3d': add('godot.svg'),
  'francosae/maneki-vfx': add('godot.svg'),
  'bitwes/gut': add('godot.svg'),
  // Effects
  'alchemist0823/three.quarks': add('threejs.svg', 'sparkle'),
  'guytevet/motion-diffusion-model': { glyph: 'person-simple-tai-chi' },
  'manimcommunity/manim': { logo: 'manim.webp' },
  'natrongithub/natron': { logo: 'natron.webp' },
  'effekseer/effekseer': { logo: 'effekseer.webp' },
  'fand/vfx-js': { logo: 'vfxjs.webp' },
  'mattdesl/gifenc': { glyph: 'gif' },
  'motion-canvas/motion-canvas': { logo: 'motioncanvas.webp' },
  'pmndrs/postprocessing': { logo: 'threejs.svg' },
  'remotion-dev/skills': { logo: 'remotion.webp' },
  'tsparticles/tsparticles': { glyph: 'confetti' },
  // Sound
  'killedbyapixel/zzfx': only('game-sound.webp'),
  'tonejs/tone.js': { logo: 'tone.webp' },
  'elemaudio/elementary': { logo: 'elementary.webp' },
  'goldfire/howler.js': { glyph: 'speaker-high' },
  'katspaugh/wavesurfer.js': { glyph: 'waveform' },
  // Seeing and tracking
  'google-ai-edge/mediapipe': { logo: 'mediapipe.svg' },
  'introlab/rtabmap': { glyph: 'scan' },
  'open-mmlab/mmpose': { logo: 'mmlab.webp' },
  'opencv/opencv': { logo: 'opencv.svg' },
  'yohanshin/wham': { glyph: 'person-simple-walk' },
  // Robots
  'berkeleyautomation/berkeley-agentic-robotics-toolkit': { glyph: 'robot' },
  'arpitg1304/robotics-agent-skills': { glyph: 'tree-structure' },
  'robotmcp/ros-mcp-server': { logo: 'ros.svg' },
  'arise-initiative/robosuite': { logo: 'arise.webp', wordmark: true },
  'ericguo5513/humanml3d': { glyph: 'person-arms-spread' },
  'huggingface/lerobot': { logo: 'huggingface.svg' },
  'isaac-sim/isaaclab': { logo: 'nvidia.svg' },
  'openvla/openvla': { logo: 'openvla.webp' },
  'real-stanford/diffusion_policy': { glyph: 'robot' },
  'genesis-embodied-ai/genesis-world': { logo: 'genesis.webp' },
  'google-deepmind/mujoco': { logo: 'deepmind.webp' },
  'google-deepmind/mujoco_menagerie': add('deepmind.webp', 'robot'),
  'moveit/moveit2': { logo: 'moveit.webp' },
  'ros-navigation/navigation2': { logo: 'nav2.webp' },
  'stack-of-tasks/pinocchio': { glyph: 'gear-six' },
  'freertos/freertos-kernel': { logo: 'freertos.webp', wordmark: true },
  'klipper3d/klipper': { logo: 'klipper.webp', wordmark: true },
  'betaflight/betaflight': { logo: 'betaflight.webp' },
  'meshtastic/firmware': { logo: 'meshtastic.webp' },
  'wled/wled': { logo: 'wled.webp' },
  'atsushisakai/pythonrobotics': { logo: 'python.svg' },
  'petercorke/robotics-toolbox-python': add('python.svg', 'robot'),
  // Design and CAD
  'createjs/tweenjs': { logo: 'createjs.webp' },
  'airbnb/lottie-web': { logo: 'lottie.svg' },
  'flohoeller/affectui': add('react.svg', 'tree-structure'),
  'franciscop/ola': { glyph: 'wave-sine' },
  'jeremyckahn/shifty': { glyph: 'arrows-left-right' },
  'jonobr1/two.js': { glyph: 'bounding-box' },
  'juliangarnier/anime': only('anime.webp'),
  'konvajs/konva': { logo: 'konva.webp' },
  'lume/lume': { logo: 'lume.webp' },
  'motiondivision/motion': { logo: 'motion.webp' },
  'cadquery/cadquery': { logo: 'cadquery.webp' },
  'freecad/freecad': { logo: 'freecad.svg' },
  'ifcopenshell/ifcopenshell': { logo: 'ifcopenshell.webp' },
  'build123d/build123d': { logo: 'build123d.webp' },
  'mozman/ezdxf': { glyph: 'ruler' },
};

/** Real showcase images stored in public/github/previews, keyed by "owner/repo" in lower case. */
export const PREVIEWS: Record<string, string> = {
  'bndrwe/bob': 'bob.webp',
  'xirtus/mapsynth': 'mapsynth.webp',
  'pmndrs/postprocessing': 'postprocessing.webp',
  'patriciogonzalezvivo/lygia': 'lygia.webp',
  '00vchannel/00gamedevs-vfx-library': 'vfx-library.webp',
  'paveldogreat/webgl-fluid-simulation': 'webgl-fluid.webp',
  'mxgmn/wavefunctioncollapse': 'wfc.webp',
  'dgreenheck/ez-tree': 'ez-tree.webp',
  'zyfou/proceduralterrains': 'procedural-terrains.webp',
  'sparkjsdev/spark': 'spark.webp',
  'mrdoob/three.js': 'threejs.webp',
  'babylonjs/babylon.js': 'babylonjs.webp',
};

/** 3D backdrop renders for each category, stored in public/github/previews, so every repo card has rich artwork. */
export const CATEGORY_BACKDROPS: Record<PickCategory, string> = {
  games: 'cat-games.webp',
  webgames: 'cat-webgames.webp',
  vfx: 'cat-vfx.webp',
  sound: 'cat-sound.webp',
  vision: 'cat-vision.webp',
  agents: 'cat-agents.webp',
  training: 'cat-training.webp',
  simulation: 'cat-simulation.webp',
  control: 'cat-control.webp',
  hardware: 'cat-hardware.webp',
  learning: 'cat-learning.webp',
  design: 'cat-design.webp',
  cad: 'cat-cad.webp',
  other: 'cat-other.webp',
};

/** Address of a repo's preview image when one is bundled. */
export const previewOf = (repo: string): string | undefined => {
  const file = PREVIEWS[repo.toLowerCase()];
  return file ? `/github/previews/${file}` : undefined;
};

/** Always returns an artwork backdrop for a pick: its bespoke preview image first, else its category's 3D backdrop. */
export const backdropOf = (pick: Pick<GithubRepoPick, 'repo' | 'category'>): { src: string; specific: boolean } => {
  const specific = previewOf(pick.repo);
  if (specific) return { src: specific, specific: true };
  return { src: `/github/previews/${CATEGORY_BACKDROPS[pick.category] ?? CATEGORY_BACKDROPS.other}`, specific: false };
};

export interface PickLook extends Sign {
  /** Address of the logo, when there is one. */
  logo?: string;
  /** The logo is a finished square picture; otherwise it is a mark that needs room around it. */
  square: boolean;
  symbolFirst: boolean;
  /** Show the second, small tile. */
  badge: boolean;
}

/** What to draw for a pick. */
export const lookOf = (pick: Pick<GithubRepoPick, 'repo' | 'role' | 'category'>): PickLook => {
  const mark = MARKS[pick.repo.toLowerCase()] ?? {};
  const sign = pick.role ? ROLE_SIGN[pick.role] : CATEGORY_SIGN[pick.category] ?? CATEGORY_SIGN.other;
  return {
    glyph: mark.glyph ?? sign.glyph,
    color: sign.color,
    logo: mark.logo && `/github/logos/${mark.logo}`,
    square: !!mark.logo?.endsWith('.webp'),
    symbolFirst: !mark.logo || !!mark.symbolFirst,
    badge: !!mark.logo && !mark.wordmark && !mark.alone,
  };
};

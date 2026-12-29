// The animation library as data: packs, their models and clips. All files are CC0 and live in public/animations/.
// No "@/" imports, so tests/animations.test.mjs can load this file directly.

export interface AnimationModel {
  id: string;
  name: string;
  /** Address of the GLB under public/. */
  file: string;
  /** Where the model came from. */
  source: string;
  /** A picture the GLB loads from next to itself. */
  texture?: string;
}

export interface AnimationPack {
  id: string;
  name: string;
  credit: 'Quaternius' | 'Kenney';
  /** Put before a clip name inside the GLB. */
  prefix: string;
  /** Where the camera stands, in radians: around the model (0 is in front) and above it. */
  view: { azimuth: number; elevation: number };
  /** The first one is the default. */
  models: AnimationModel[];
  /** Clip names without the prefix. */
  clips: string[];
}

const words = (list: string) => list.trim().split(/\s+/);

const model = (folder: string, id: string, name: string, source: string): AnimationModel => ({ id, name, file: `/animations/${folder}/${id}.glb`, source });
const pizza = (folder: string, id: string, name: string, code: string) => model(folder, id, name, `https://poly.pizza/m/${code}`);
const kenney = (id: string, name: string): AnimationModel => ({
  ...model('kenney-mini', id, name, 'https://kenney.nl/assets/mini-characters'),
  texture: '/animations/kenney-mini/Textures/colormap.png',
});

const FRONT = { azimuth: 0.5, elevation: 0.15 };
const SIDE = { azimuth: 1.05, elevation: 0.2 };

export const ANIMATION_PACKS: AnimationPack[] = [
  {
    id: 'mannequin',
    name: 'Mannequin',
    credit: 'Quaternius',
    prefix: '',
    view: FRONT,
    models: [model('mannequin', 'mannequin', 'Mannequin', 'https://quaternius.com/packs/universalanimationlibrary.html')],
    clips: words(`
      Idle_Loop Walk_Loop Walk_Formal_Loop Jog_Fwd_Loop Sprint_Loop Jump_Start Jump_Loop Jump_Land Roll Roll_RM
      Crouch_Idle_Loop Crouch_Fwd_Loop Sitting_Enter Sitting_Idle_Loop Sitting_Talking_Loop Sitting_Exit Driving_Loop
      Dance_Loop Idle_Talking_Loop Idle_Torch_Loop Interact PickUp_Table Fixing_Kneeling Push_Loop Swim_Idle_Loop Swim_Fwd_Loop
      Punch_Enter Punch_Jab Punch_Cross Hit_Chest Hit_Head Death01 Sword_Idle Sword_Attack Sword_Attack_RM
      Pistol_Idle_Loop Pistol_Aim_Neutral Pistol_Aim_Up Pistol_Aim_Down Pistol_Shoot Pistol_Reload
      Spell_Simple_Enter Spell_Simple_Idle_Loop Spell_Simple_Shoot Spell_Simple_Exit
    `),
  },
  {
    id: 'men',
    name: 'Modular men',
    credit: 'Quaternius',
    prefix: 'CharacterArmature|',
    view: FRONT,
    models: [
      pizza('modular-men', 'adventurer', 'Adventurer', '5EGWBMpuXq'),
      pizza('modular-men', 'astronaut', 'Astronaut', '3hC2i0CTuO'),
      pizza('modular-men', 'casual-character', 'Casual character', 'kZ3DmIoGip'),
      pizza('modular-men', 'king', 'King', 'I1gTjmuK2m'),
    ],
    clips: words(`
      Idle Idle_Neutral Walk Run Run_Back Run_Left Run_Right Roll Wave Interact
      Kick_Left Kick_Right Punch_Left Punch_Right HitRecieve HitRecieve_2 Death
      Idle_Gun Idle_Gun_Pointing Idle_Gun_Shoot Gun_Shoot Run_Shoot Idle_Sword Sword_Slash
    `),
  },
  {
    id: 'women',
    name: 'Animated women',
    credit: 'Quaternius',
    prefix: 'HumanArmature|Female_',
    view: FRONT,
    models: [pizza('women', 'woman-casual', 'Casual woman', 'jpKRgGDxhk'), pizza('women', 'woman-in-dress', 'Woman in a dress', 'zMyPlQXBzq')],
    clips: words('Idle Standing Walk Run Jump RunningJump Sitting Clapping Punch SwordSlash Death'),
  },
  {
    id: 'mini',
    name: 'Mini characters',
    credit: 'Kenney',
    prefix: '',
    view: { azimuth: 0.5, elevation: 0.25 },
    models: [
      kenney('character-female-a', 'Female A'),
      kenney('character-male-a', 'Male A'),
      kenney('character-female-b', 'Female B'),
      kenney('character-male-b', 'Male B'),
    ],
    clips: words(`
      idle static walk sprint jump fall crouch sit drive die pick-up emote-yes emote-no
      holding-right holding-left holding-both holding-right-shoot holding-left-shoot holding-both-shoot
      attack-melee-right attack-melee-left attack-kick-right attack-kick-left interact-right interact-left
      wheelchair-sit wheelchair-look-left wheelchair-look-right
      wheelchair-move-forward wheelchair-move-back wheelchair-move-left wheelchair-move-right
    `),
  },
  {
    id: 'horses',
    name: 'Horse family',
    credit: 'Quaternius',
    prefix: 'AnimalArmature|',
    view: SIDE,
    models: [
      pizza('horses', 'horse', 'Horse', 'qvTrSG9pZF'),
      pizza('horses', 'alpaca', 'Alpaca', 'bCVFD48i2l'),
      pizza('horses', 'bull', 'Bull', 'a8PIIYwF7r'),
      pizza('horses', 'cow', 'Cow', '26zM1outCr'),
      pizza('horses', 'deer', 'Deer', 'T6Cs7tmMHJ'),
      pizza('horses', 'donkey', 'Donkey', 'qmX6nhnvp7'),
      pizza('horses', 'stag', 'Stag', 'tQdzbZ1Cmw'),
      pizza('horses', 'white-horse', 'White horse', 'bEdE4rmZy9'),
    ],
    clips: words('Idle Idle_2 Idle_Headlow Eating Walk Gallop Gallop_Jump Jump_toIdle Attack_Headbutt Attack_Kick Idle_HitReact_Left Idle_HitReact_Right Death'),
  },
  {
    id: 'dogs',
    name: 'Dog family',
    credit: 'Quaternius',
    prefix: 'AnimalArmature|',
    view: SIDE,
    models: [
      pizza('dogs', 'fox', 'Fox', 'Bc97C66HKi'),
      pizza('dogs', 'husky', 'Husky', 'wcWiuEqwzq'),
      pizza('dogs', 'shiba-inu', 'Shiba Inu', 'y4wdQpg767'),
      pizza('dogs', 'wolf', 'Wolf', 'P1gU3Qkr9r'),
    ],
    clips: words('Idle Idle_2 Idle_2_HeadLow Eating Walk Gallop Gallop_Jump Jump_ToIdle Attack Idle_HitReact_Left Idle_HitReact_Right Death'),
  },
  {
    id: 'fish',
    name: 'Fish',
    credit: 'Quaternius',
    prefix: 'Fish_Armature|',
    view: SIDE,
    models: [pizza('fish', 'goldfish', 'Goldfish', 'qS6CgsWFAh'), pizza('fish', 'koi', 'Koi', 'qyGtRmhgzl')],
    clips: words('Swimming_Normal Swimming_Fast Swimming_Impulse Attack Out_Of_Water Death'),
  },
  {
    id: 'frog',
    name: 'Frog',
    credit: 'Quaternius',
    prefix: 'FrogArmature|Frog_',
    view: { azimuth: 0.7, elevation: 0.3 },
    models: [pizza('frog', 'frog', 'Frog', '9Z2V8fpazF')],
    clips: words('Idle Jump Attack Death'),
  },
];

/** The clip's name inside a GLB. Some files hold a clip twice, or only without the prefix. */
export const resolveClip = (available: string[], prefix: string, clip: string): string | undefined =>
  available.includes(prefix + clip) ? prefix + clip : available.includes(clip) ? clip : undefined;

/** "Walk_Formal_Loop" reads as "Walk formal", marked as a loop. */
export const readClip = (clip: string): { name: string; loop: boolean } => {
  const loop = /[_ -]loop$/i.test(clip);
  const rootMotion = /_RM(_|$)/.test(clip);
  const text = clip
    .replace(/[_ -]loop$/i, '')
    .replace(/_RM(?=_|$)/, '')
    .replace(/Recieve/g, 'Receive')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\bfwd\b/g, 'forward')
    .trim();
  return { name: text.charAt(0).toUpperCase() + text.slice(1) + (rootMotion ? ' (root motion)' : ''), loop };
};

export interface AnimationCardData {
  key: string;
  pack: AnimationPack;
  clip: string;
  name: string;
  loop: boolean;
}

export const ANIMATION_CARDS: AnimationCardData[] = ANIMATION_PACKS.flatMap((pack) =>
  pack.clips.map((clip) => ({ key: `${pack.id}:${clip}`, pack, clip, ...readClip(clip) }))
);

/** Cards whose clip name holds every word of the query, as shown or as written in the file. */
export const searchCards = (query: string, cards: AnimationCardData[] = ANIMATION_CARDS): AnimationCardData[] => {
  const wanted = query.toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter((c) => {
    const text = `${c.name} ${c.clip} ${c.loop ? 'loop' : ''}`.toLowerCase();
    return wanted.every((w) => text.includes(w));
  });
};

/** Cards beside each other in a grid this many pixels wide: two on a phone, four or more on a laptop, at most eight. */
export const animationColumnsFor = (width: number): number => Math.min(8, Math.max(2, Math.floor((width + 12) / (200 + 12))));

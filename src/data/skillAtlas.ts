// The Skill Atlas: skills and prompt words, each shown with a picture. Pictures are AI-generated illustrations.

import { FIELDS_1, TERMS_1 } from './atlasMore1.ts';
import { FIELDS_2, TERMS_2 } from './atlasMore2.ts';

export interface AtlasStep {
  name: string;
  /** What looks wrong before this step. */
  problem: string;
  prompt: string;
  before?: string;
  after?: string;
}

export interface AtlasEntry {
  id: string;
  name: string;
  field: string;
  line: string;
  about: string;
  prompt: string;
  /** Picture names in /skill-atlas, without ".webp". */
  image: string;
  before?: string;
  labels?: [string, string];
  steps?: AtlasStep[];
  /** Address of the skill file, for entries that are skills. */
  skill?: string;
}

export const FIELDS = ['Skills', 'Cinematography', 'Graphics', 'Photography', ...FIELDS_1, ...FIELDS_2] as const;

export const pic = (name: string) => `/skill-atlas/${name}.webp`;

const term = (id: string, name: string, field: string, line: string, prompt: string, compare = true): AtlasEntry => ({
  id,
  name,
  field,
  line,
  about: `${line} Name it in your prompt, say where it goes, and say what must stay the same.`,
  prompt,
  image: id,
  ...(compare ? { before: `${id}-before`, labels: ['Without', name] as [string, string] } : {}),
});

export const ENTRIES: AtlasEntry[] = [
  {
    id: 'frame-check',
    name: 'Frame check',
    field: 'Skills',
    line: 'Five checks a picture must pass before it goes into a video or a game.',
    about: 'Scores a frame from 1 to 5 on thumbnail readability, key light, colour, shadows and depth. One score below 4 rejects it, with one change to make for each failed check.',
    prompt: 'Run frame-check on this frame. Score all five checks, say what you see for each, and reject it if any score is below 4. For every failed check give one change I can paste into the next prompt, and say what to keep.',
    image: 'frame',
    before: 'frame-bad',
    labels: ['Rejected', 'Passes'],
    skill: '/skills/frame-check/SKILL.md',
    steps: [
      { name: 'Readable as a thumbnail', problem: 'The eye does not know where to look', prompt: 'Remove the objects that compete with the explorer. Keep one clear subject that still reads when the picture is shrunk very small. Keep the camera and the setting.', before: 'frame-clutter', after: 'frame' },
      { name: 'One key light', problem: 'Everything is lit the same', prompt: 'Add one warm key light from the lantern so it falls on the explorer, and let the rest of the scene sit darker. Keep the colours and the composition.', before: 'frame-flatlight', after: 'frame' },
      { name: 'Colour on the subject', problem: 'Every colour shouts', prompt: 'Mute the surroundings to blue-green and keep only 10 to 15 percent of the frame loud, on the subject. Keep the light as it is.', before: 'frame-loud', after: 'frame' },
      { name: 'Shadows with detail', problem: 'Shadows are solid black', prompt: 'Lift the shadows until things are visible inside them, without making them flat. Keep the dusk mood.', before: 'frame-crushed', after: 'frame' },
      { name: 'Three planes of depth', problem: 'It looks like one flat layer', prompt: 'Add dark foreground leaves, keep the explorer in the middle ground, and fade the temple and hills with mist. Keep the pose and the light.', before: 'frame-flat', after: 'frame' },
    ],
  },
  {
    id: 'blender-game-buildings',
    name: 'Blender game buildings',
    field: 'Skills',
    line: 'Buildings and good-looking interiors for games, and cheap fake rooms behind windows.',
    about: 'Tells your agent the real sizes, the order to place furniture, how to light a room, and how to fake the rooms nobody can enter. The fake-room shader in it is an untested starting point.',
    prompt: 'Use the blender-game-buildings skill. Make a cosy cabin room the player can walk into, at real-world scale, with a fireplace as the focal point, two warm lamps and cooler window light. Check the renders from player height before you call it done.',
    image: 'room',
    before: 'room-bad',
    labels: ['Blockout', 'Finished'],
    skill: '/skills/blender-game-buildings/SKILL.md',
    steps: [
      { name: 'Scale and layout', problem: 'Furniture floats and sizes feel wrong', prompt: 'Set doors 2.1 m high, chair seats 0.45 m, tables 0.75 m. Choose one focal point and turn the large furniture toward it. Leave 0.9 m to walk.' },
      { name: 'Materials', problem: 'Large flat single-colour surfaces', prompt: 'Give large surfaces PBR materials with roughness variation, bevel hard edges slightly, and keep a 60, 30, 10 palette.' },
      { name: 'Light', problem: 'One even light from the ceiling', prompt: 'Replace the ceiling light with two warm lamps around 2800 K and cooler window light. Light the focal point most and leave some corners darker.' },
      { name: 'Fake rooms', problem: 'Windows are flat, or every room is modelled', prompt: 'For rooms seen only from outside, render an equirectangular panorama of a box room and show it with interior mapping. Test first with six labelled walls.' },
    ],
  },
  term('establishing-shot', 'Establishing shot', 'Cinematography', 'A wide shot that shows where a scene takes place.', 'Open with an establishing shot: the traveller tiny in a vast desert, the city far behind, warm sunset light.'),
  term('dutch-angle', 'Dutch angle', 'Cinematography', 'A tilted camera that makes a scene feel uneasy.', 'Shoot the corridor with a dutch angle, about 20 degrees, red light from one side, the figure off centre.'),
  term('extreme-close-up', 'Extreme close-up', 'Cinematography', 'One detail fills the frame.', 'Extreme close-up of an eye filling the frame, sharp iris, soft window reflection.'),
  term('overhead-shot', 'Overhead shot', 'Cinematography', 'The camera looks straight down.', 'Overhead shot looking straight down a spiral staircase so it reads as one shape.'),
  term('volumetric-light', 'Volumetric light', 'Graphics', 'Light made visible in the air, as rays through mist.', 'Add volumetric light: sun rays through morning mist between the trees. Keep the trees and the camera.'),
  term('subsurface-scattering', 'Subsurface scattering', 'Graphics', 'Light goes into a material and glows from inside.', 'Give the jade rabbit subsurface scattering, lit from behind so the thin ears glow. Keep the shape.'),
  term('cel-shading', 'Cel shading', 'Graphics', 'Flat bands of colour with ink outlines.', 'Render the robot with cel shading: two or three flat tone bands and clean dark outlines. Keep the pose.'),
  term('ambient-occlusion', 'Ambient occlusion', 'Graphics', 'Soft darkening where surfaces meet.', 'Add ambient occlusion so the shapes have soft contact shadows and sit on the floor. Keep them white.'),
  term('long-exposure', 'Long exposure', 'Photography', 'Moving things become smooth trails.', 'Long exposure of a night highway, car lights drawn into smooth red and white trails, sharp road.'),
  term('macro', 'Macro', 'Photography', 'A small subject, very large and sharp.', 'Macro photograph of a ladybird with water drops, shallow focus, soft green background.'),
  term('tilt-shift', 'Tilt-shift miniature', 'Photography', 'A real place that looks like a toy model.', 'Tilt-shift view of a busy street from above, sharp band in the middle, blur above and below, bright colours.'),
  term('golden-hour', 'Golden hour', 'Photography', 'Low warm sun with long soft shadows.', 'Set it at golden hour: low warm sun, long shadows over the fields, gentle haze. Keep the landscape.'),
  ...[...TERMS_1, ...TERMS_2].map((t) => term(...t, false)),
];

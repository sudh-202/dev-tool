/**
 * GitHub picks: curated collections of repositories, shown at /github.
 * Not part of the tools catalog. To add a collection, append one object to GITHUB_COLLECTIONS.
 * To add a kind of repo, add one entry to PICK_CATEGORIES (plain words, no jargon).
 *
 * Copy rules: `what` is one short plain line written from the repo's README, `bestFor` names
 * the audience. `language` is the main language GitHub reports (null when none).
 * Star counts are never stored here: the page fetches them live.
 */

export const PICK_CATEGORIES = {
  agents: { label: 'Connect AI agents', blurb: 'Let Claude and other AI agents control or code robots.' },
  training: { label: 'Train robots', blurb: 'Teach robots skills from data, demos or trial and error.' },
  simulation: { label: 'Simulate', blurb: 'Test robots in a virtual world before touching hardware.' },
  control: { label: 'Plan and control', blurb: 'Move arms, drive mobile robots and work out the physics.' },
  learning: { label: 'Learn the basics', blurb: 'Readable code and toolboxes for studying robotics.' },
  vision: { label: 'Help robots see', blurb: 'Cameras, 3D maps and understanding what is in front of the robot.' },
  hardware: { label: 'Build the hardware', blurb: 'Firmware that runs on boards, motors, drones, printers and lights.' },
  sound: { label: 'Sound design', blurb: 'Make music and sound effects, and play audio in web pages and games.' },
  vfx: { label: 'Visual effects', blurb: 'Particles, glows and other effects for the web, games and film.' },
  design: { label: 'Design and UI', blurb: 'Ready-made buttons, forms, layouts and design tools for websites and apps.' },
  other: { label: 'Worth a look', blurb: 'Useful repos that do not fit the groups above.' },
} as const;

export type PickCategory = keyof typeof PICK_CATEGORIES;

export interface GithubRepoPick {
  /** "owner/repo", exactly as on GitHub. */
  repo: string;
  /** Display name. */
  name: string;
  category: PickCategory;
  /** One short plain line on what it does. */
  what: string;
  /** Who it suits, one short line. */
  bestFor: string;
  /** Extra search words; not shown. */
  tags: string[];
  language: string | null;
  /** Licence GitHub reports or the LICENSE file names, e.g. "MIT" (null when not clearly stated). */
  license?: string | null;
  /** Two or three short phrases on what people do with it. */
  useCases?: string[];
  /** Install command, word for word from the README (null when it gives none). */
  install?: string | null;
  /** ISO date these facts were last read from the repo. */
  checkedAt?: string;
}

export interface GithubCollection {
  /** URL-safe id, unique across collections. */
  id: string;
  title: string;
  source: {
    url: string;
    author: string;
    handle?: string;
    /** Where it was posted, e.g. "X". */
    platform: string;
  };
  /** ISO date the collection was added here. */
  added: string;
  repos: GithubRepoPick[];
}

export const repoUrl = (repo: string) => `https://github.com/${repo}`;

export const GITHUB_COLLECTIONS: GithubCollection[] = [
  {
    id: 'robotics-for-ai-agents',
    title: '14 repos that make your AI agent way better at robotics',
    source: {
      url: 'https://x.com/0x_meden/status/2134268463031955750',
      author: 'Martin',
      handle: '0x_meden',
      platform: 'X',
    },
    added: '2026-12-20',
    repos: [
      {
        repo: 'robotmcp/ros-mcp-server',
        name: 'ROS MCP Server',
        category: 'agents',
        what: 'Lets Claude, GPT or Gemini see and drive a ROS robot, with no robot code changes.',
        bestFor: 'People wiring LLM agents to robots',
        tags: ['MCP', 'ROS', 'LLM'],
        language: 'Python',
        license: 'Apache-2.0',
      },
      {
        repo: 'arpitg1304/robotics-agent-skills',
        name: 'Robotics Agent Skills',
        category: 'agents',
        what: '28 skills that help coding agents write robot code and test it in simulation.',
        bestFor: 'Claude Code and Cursor users',
        tags: ['skills', 'ROS 2', 'MuJoCo', 'Claude Code'],
        language: 'Python',
        license: 'Apache-2.0',
      },
      {
        repo: 'BerkeleyAutomation/Berkeley-Agentic-Robotics-Toolkit',
        name: 'Berkeley Agentic Robotics Toolkit',
        category: 'agents',
        what: 'Berkeley tools (beta) where coding agents build simulations and improve robot policies.',
        bestFor: 'Researchers exploring agent-driven robotics',
        tags: ['agentic', 'research', 'beta'],
        language: null,
        license: null,
      },
      {
        repo: 'huggingface/lerobot',
        name: 'LeRobot',
        category: 'training',
        what: 'Hugging Face’s datasets, pretrained models and tools for real robots, in PyTorch.',
        bestFor: 'Beginners and hobbyists with a real robot arm',
        tags: ['datasets', 'PyTorch', 'imitation learning'],
        language: 'Python',
        license: 'Apache-2.0',
      },
      {
        repo: 'google-deepmind/mujoco',
        name: 'MuJoCo',
        category: 'simulation',
        what: 'A fast, accurate physics engine for simulating robots, from Google DeepMind.',
        bestFor: 'Anyone simulating robots or doing RL research',
        tags: ['physics', 'RL', 'DeepMind'],
        language: 'C++',
        license: 'Apache-2.0',
      },
      {
        repo: 'google-deepmind/mujoco_menagerie',
        name: 'MuJoCo Menagerie',
        category: 'simulation',
        what: 'Ready-made, well-tuned models of real robots for MuJoCo.',
        bestFor: 'Anyone who needs a robot model that just works',
        tags: ['models', 'assets', 'MuJoCo'],
        language: 'Python',
        license: null,
      },
      {
        repo: 'Genesis-Embodied-AI/genesis-world',
        name: 'Genesis World',
        category: 'simulation',
        what: 'A Python physics simulator with realistic rendering that scales from laptop to GPU cluster.',
        bestFor: 'Researchers generating training data at scale',
        tags: ['embodied AI', 'GPU', 'rendering'],
        language: 'Python',
        license: 'Apache-2.0',
      },
      {
        repo: 'isaac-sim/IsaacLab',
        name: 'Isaac Lab',
        category: 'training',
        what: 'NVIDIA’s GPU framework for training robot skills in simulation and moving them to real robots.',
        bestFor: 'RL researchers with NVIDIA GPUs',
        tags: ['RL', 'sim-to-real', 'NVIDIA'],
        language: 'Python',
        license: 'BSD-3-Clause',
      },
      {
        repo: 'ARISE-Initiative/robosuite',
        name: 'robosuite',
        category: 'training',
        what: 'Ready-made robot tasks and benchmarks for comparing learning methods, built on MuJoCo.',
        bestFor: 'Researchers benchmarking robot learning',
        tags: ['benchmark', 'manipulation', 'MuJoCo'],
        language: 'Python',
        license: 'MIT',
      },
      {
        repo: 'moveit/moveit2',
        name: 'MoveIt 2',
        category: 'control',
        what: 'The standard way to plan safe, collision-free motion for robot arms on ROS 2.',
        bestFor: 'ROS 2 developers building robot arms',
        tags: ['motion planning', 'ROS 2', 'arms'],
        language: 'C++',
        license: 'BSD-3-Clause',
      },
      {
        repo: 'ros-navigation/navigation2',
        name: 'Nav2',
        category: 'control',
        what: 'Gets mobile robots from A to B on ROS 2, with swappable planners.',
        bestFor: 'ROS 2 developers building mobile robots',
        tags: ['navigation', 'ROS 2', 'mobile'],
        language: 'C++',
        license: null,
      },
      {
        repo: 'stack-of-tasks/pinocchio',
        name: 'Pinocchio',
        category: 'control',
        what: 'A fast library for robot kinematics and dynamics, in C++ with Python bindings.',
        bestFor: 'Control and motion-planning engineers',
        tags: ['dynamics', 'kinematics', 'C++'],
        language: 'C++',
        license: 'BSD-2-Clause',
      },
      {
        repo: 'petercorke/robotics-toolbox-python',
        name: 'Robotics Toolbox for Python',
        category: 'learning',
        what: 'Peter Corke’s toolbox for robot kinematics, dynamics and trajectories.',
        bestFor: 'Robotics students and teachers',
        tags: ['education', 'kinematics'],
        language: 'Python',
        license: 'MIT',
      },
      {
        repo: 'AtsushiSakai/PythonRobotics',
        name: 'PythonRobotics',
        category: 'learning',
        what: 'Simple Python code and a free textbook for core robotics algorithms like SLAM and path planning.',
        bestFor: 'Learners who want algorithms explained in code',
        tags: ['algorithms', 'SLAM', 'path planning'],
        language: 'Python',
        license: 'MIT',
      },
    ],
  },
  {
    id: 'robotics-stack-in-10-repos',
    title: '10 repos that cover a whole robotics stack',
    source: {
      url: 'https://x.com/Sprytixl/status/2134245575323230259',
      author: 'Sprytix',
      handle: 'Sprytixl',
      platform: 'X',
    },
    added: '2026-12-20',
    repos: [
      {
        repo: 'openvla/openvla',
        name: 'OpenVLA',
        category: 'training',
        what: 'An open AI model that looks at a scene and an instruction, then decides how a robot arm should move.',
        bestFor: 'Researchers teaching arms from camera and text',
        tags: ['vision-language-action', 'manipulation', 'model'],
        language: 'Python',
        license: 'MIT',
      },
      {
        repo: 'real-stanford/diffusion_policy',
        name: 'Diffusion Policy',
        category: 'training',
        what: 'Stanford’s method for robots that learn actions by copying human demonstrations.',
        bestFor: 'Researchers working on learning from demos',
        tags: ['imitation learning', 'diffusion', 'Stanford'],
        language: 'Python',
        license: 'MIT',
      },
      {
        repo: 'isaac-sim/IsaacLab',
        name: 'Isaac Lab',
        category: 'training',
        what: 'NVIDIA’s GPU framework for training robot skills in simulation and moving them to real robots.',
        bestFor: 'RL researchers with NVIDIA GPUs',
        tags: ['RL', 'sim-to-real', 'NVIDIA'],
        language: 'Python',
        license: 'BSD-3-Clause',
      },
      {
        repo: 'opencv/opencv',
        name: 'OpenCV',
        category: 'vision',
        what: 'The most used computer vision library: read images, track objects, calibrate cameras.',
        bestFor: 'Anyone giving a robot or app a camera',
        tags: ['computer vision', 'images', 'camera'],
        language: 'C++',
        license: 'Apache-2.0',
      },
      {
        repo: 'introlab/rtabmap',
        name: 'RTAB-Map',
        category: 'vision',
        what: 'Builds a 3D map of the space around a robot from camera or lidar data, so it knows where it is.',
        bestFor: 'Mobile robot builders who need mapping',
        tags: ['SLAM', '3D map', 'lidar'],
        language: 'C++',
        license: null,
      },
      {
        repo: 'FreeRTOS/FreeRTOS-Kernel',
        name: 'FreeRTOS Kernel',
        category: 'hardware',
        what: 'A tiny real-time operating system that runs many tasks on a microcontroller on time.',
        bestFor: 'Embedded engineers programming microcontrollers',
        tags: ['RTOS', 'embedded', 'microcontroller'],
        language: 'C',
        license: 'MIT',
      },
      {
        repo: 'betaflight/betaflight',
        name: 'Betaflight',
        category: 'hardware',
        what: 'Open-source flight controller firmware that keeps a drone stable using its gyroscope.',
        bestFor: 'Drone builders and FPV pilots',
        tags: ['drone', 'flight controller', 'gyroscope'],
        language: 'C',
        license: 'GPL-3.0',
      },
      {
        repo: 'Klipper3d/klipper',
        name: 'Klipper',
        category: 'hardware',
        what: '3D printer firmware that moves stepper motors precisely and runs fast.',
        bestFor: '3D printer owners and motor-control tinkerers',
        tags: ['3D printing', 'stepper motor', 'firmware'],
        language: 'C',
        license: 'GPL-3.0',
      },
      {
        repo: 'meshtastic/firmware',
        name: 'Meshtastic',
        category: 'hardware',
        what: 'Off-grid radio messaging: small LoRa devices pass messages along with no internet.',
        bestFor: 'Hikers, hobbyists and teams that need off-grid links',
        tags: ['LoRa', 'mesh', 'radio'],
        language: 'C++',
        license: 'GPL-3.0',
      },
      {
        repo: 'wled/WLED',
        name: 'WLED',
        category: 'hardware',
        what: 'Control LED strips and effects over WiFi from an ESP32 board.',
        bestFor: 'Makers adding lights to a project',
        tags: ['LED', 'ESP32', 'WiFi'],
        language: 'C++',
        license: 'EUPL-1.2',
      },
    ],
  },
  {
    id: 'sound-and-vfx',
    title: 'Sound design and VFX for the web, games and film',
    source: { url: '/github', author: 'DevTools', platform: 'DevTools' },
    added: '2026-12-22',
    repos: [
      {
        repo: 'Tonejs/Tone.js',
        name: 'Tone.js',
        category: 'sound',
        what: 'Make interactive music in the browser, with ready synths, effects and precise timing.',
        bestFor: 'Web developers making music or sound toys',
        tags: ['web audio', 'synth', 'music', 'audio effects', 'sequencer'],
        language: 'TypeScript',
        license: 'MIT',
        useCases: ['play synths and samples in a web page', 'schedule notes and loops in time', 'add audio effects'],
        install: 'npm install tone',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'goldfire/howler.js',
        name: 'howler.js',
        category: 'sound',
        what: 'Plays sound in web pages and games, with fades, sound sprites and 3D positioning.',
        bestFor: 'Web and browser game developers who need reliable audio',
        tags: ['web audio', 'audio player', 'sound effects', 'game audio', 'spatial audio'],
        language: 'JavaScript',
        license: 'MIT',
        useCases: ['play music and sound effects in a browser game', 'fade, loop and change the speed of a sound', 'place sounds in 3D space'],
        install: 'npm install howler',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'katspaugh/wavesurfer.js',
        name: 'wavesurfer.js',
        category: 'sound',
        what: 'Shows an audio file as an interactive waveform and plays it in a web page.',
        bestFor: 'Anyone building an audio player or editor for the web',
        tags: ['waveform', 'audio player', 'web audio', 'spectrogram', 'recording'],
        language: 'TypeScript',
        license: 'BSD-3-Clause',
        useCases: ['show a waveform player on a page', 'mark regions in an audio file', 'record from the microphone'],
        install: 'npm install --save wavesurfer.js',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'KilledByAPixel/ZzFX',
        name: 'ZzFX',
        category: 'sound',
        what: 'A tiny generator that makes game sound effects from a short list of numbers, in under 1 KB.',
        bestFor: 'Game jam makers and tiny web games',
        tags: ['sound effects', 'game audio', 'sound generator', 'game jam', 'web audio'],
        language: 'JavaScript',
        license: 'MIT',
        useCases: ['add sound effects without audio files', 'design a sound in the browser and save it as WAV', 'keep a small game small'],
        install: 'npm install zzfx',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'chr15m/jsfxr',
        name: 'jsfxr',
        category: 'sound',
        what: 'Makes retro game sounds like jumps, coins, lasers and explosions, from a page or from code.',
        bestFor: 'Indie game makers who want quick retro sounds',
        tags: ['sound effects', 'sfxr', '8-bit', 'retro', 'game audio'],
        language: 'JavaScript',
        license: 'Unlicense',
        useCases: ['make a jump, coin or laser sound', 'generate sound effects from code', 'find a retro sound for a prototype'],
        install: 'npm i jsfxr',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'elemaudio/elementary',
        name: 'Elementary',
        category: 'sound',
        what: 'Write audio processing in JavaScript and run it in the browser, in Node or in an audio plugin.',
        bestFor: 'Developers building synths, effects or audio plugins',
        tags: ['audio dsp', 'web audio', 'synth', 'audio plugin', 'sound design'],
        language: 'C',
        license: 'MIT',
        useCases: ['build a synth or audio effect', 'run the same audio code in the browser and a plugin', 'render audio files offline in Node'],
        install: null,
        checkedAt: '2026-12-22',
      },
      {
        repo: 'Alchemist0823/three.quarks',
        name: 'three.quarks',
        category: 'vfx',
        what: 'A fast particle system for three.js, with a visual editor for effects.',
        bestFor: 'three.js developers adding effects to games or 3D pages',
        tags: ['particles', 'three.js', 'vfx', 'particle system', 'webgl'],
        language: 'TypeScript',
        license: 'MIT',
        useCases: ['add particle effects to a three.js scene', 'design effects in a visual editor', 'bring in particle effects from Unity'],
        install: 'npm install three.quarks',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'pmndrs/postprocessing',
        name: 'Post Processing',
        category: 'vfx',
        what: 'Adds full-screen effects such as bloom and tone mapping to three.js scenes.',
        bestFor: 'three.js developers polishing how a scene looks',
        tags: ['post-processing', 'bloom', 'three.js', 'shaders', 'webgl'],
        language: 'JavaScript',
        license: 'Zlib',
        useCases: ['add glow to a 3D scene', 'combine several screen effects', 'write a custom screen effect'],
        install: 'npm install three postprocessing',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'tsparticles/tsparticles',
        name: 'tsParticles',
        category: 'vfx',
        what: 'Adds particles, confetti and fireworks to web pages, with components for React, Vue, Angular and more.',
        bestFor: 'Web developers who want an animated background or confetti',
        tags: ['particles', 'confetti', 'fireworks', 'animated background', 'react'],
        language: 'TypeScript',
        license: 'MIT',
        useCases: ['add an animated particle background', 'show confetti when something goes well', 'add fireworks to a page'],
        install: 'npm install @tsparticles/engine',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'fand/vfx-js',
        name: 'VFX-JS',
        category: 'vfx',
        what: 'Adds WebGL effects such as glitch, pixelate and halftone to images, videos and text on a page.',
        bestFor: 'Web designers and developers who want striking pages',
        tags: ['webgl', 'glitch', 'shaders', 'image effects', 'text effects'],
        language: 'TypeScript',
        license: 'MIT',
        useCases: ['add a glitch effect to an image or heading', 'apply an effect to a video', 'write your own shader effect for a page element'],
        install: 'npm i @vfx-js/core',
        checkedAt: '2026-12-22',
      },
      {
        repo: 'effekseer/Effekseer',
        name: 'Effekseer',
        category: 'vfx',
        what: 'A visual editor for making particle effects and playing them in game engines.',
        bestFor: 'Game artists and designers who would rather not write code',
        tags: ['particles', 'particle editor', 'game vfx', 'unity', 'unreal engine', 'godot'],
        language: 'C',
        license: 'MIT',
        useCases: ['design particle effects for a game', 'play effects in Unity, Unreal Engine or Godot', 'show the same effects on the web with WebGL'],
        install: null,
        checkedAt: '2026-12-22',
      },
      {
        repo: 'NatronGitHub/Natron',
        name: 'Natron',
        category: 'vfx',
        what: 'Free node-based compositing software for film and video effects on Linux, macOS and Windows.',
        bestFor: 'Filmmakers and VFX artists who want an open-source compositor',
        tags: ['compositing', 'film vfx', 'video effects', 'nodes', 'openfx'],
        language: 'C++',
        license: 'GPL-2.0',
        useCases: ['combine footage and effects into one shot', 'draw masks by hand (rotoscoping) and track motion', 'use OpenFX plugins'],
        install: null,
        checkedAt: '2026-12-22',
      },
    ],
  },
];

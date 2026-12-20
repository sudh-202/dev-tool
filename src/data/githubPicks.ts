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
      },
      {
        repo: 'arpitg1304/robotics-agent-skills',
        name: 'Robotics Agent Skills',
        category: 'agents',
        what: '28 skills that help coding agents write robot code and test it in simulation.',
        bestFor: 'Claude Code and Cursor users',
        tags: ['skills', 'ROS 2', 'MuJoCo', 'Claude Code'],
        language: 'Python',
      },
      {
        repo: 'BerkeleyAutomation/Berkeley-Agentic-Robotics-Toolkit',
        name: 'Berkeley Agentic Robotics Toolkit',
        category: 'agents',
        what: 'Berkeley tools (beta) where coding agents build simulations and improve robot policies.',
        bestFor: 'Researchers exploring agent-driven robotics',
        tags: ['agentic', 'research', 'beta'],
        language: null,
      },
      {
        repo: 'huggingface/lerobot',
        name: 'LeRobot',
        category: 'training',
        what: 'Hugging Face’s datasets, pretrained models and tools for real robots, in PyTorch.',
        bestFor: 'Beginners and hobbyists with a real robot arm',
        tags: ['datasets', 'PyTorch', 'imitation learning'],
        language: 'Python',
      },
      {
        repo: 'google-deepmind/mujoco',
        name: 'MuJoCo',
        category: 'simulation',
        what: 'A fast, accurate physics engine for simulating robots, from Google DeepMind.',
        bestFor: 'Anyone simulating robots or doing RL research',
        tags: ['physics', 'RL', 'DeepMind'],
        language: 'C++',
      },
      {
        repo: 'google-deepmind/mujoco_menagerie',
        name: 'MuJoCo Menagerie',
        category: 'simulation',
        what: 'Ready-made, well-tuned models of real robots for MuJoCo.',
        bestFor: 'Anyone who needs a robot model that just works',
        tags: ['models', 'assets', 'MuJoCo'],
        language: 'Python',
      },
      {
        repo: 'Genesis-Embodied-AI/genesis-world',
        name: 'Genesis World',
        category: 'simulation',
        what: 'A Python physics simulator with realistic rendering that scales from laptop to GPU cluster.',
        bestFor: 'Researchers generating training data at scale',
        tags: ['embodied AI', 'GPU', 'rendering'],
        language: 'Python',
      },
      {
        repo: 'isaac-sim/IsaacLab',
        name: 'Isaac Lab',
        category: 'training',
        what: 'NVIDIA’s GPU framework for training robot skills in simulation and moving them to real robots.',
        bestFor: 'RL researchers with NVIDIA GPUs',
        tags: ['RL', 'sim-to-real', 'NVIDIA'],
        language: 'Python',
      },
      {
        repo: 'ARISE-Initiative/robosuite',
        name: 'robosuite',
        category: 'training',
        what: 'Ready-made robot tasks and benchmarks for comparing learning methods, built on MuJoCo.',
        bestFor: 'Researchers benchmarking robot learning',
        tags: ['benchmark', 'manipulation', 'MuJoCo'],
        language: 'Python',
      },
      {
        repo: 'moveit/moveit2',
        name: 'MoveIt 2',
        category: 'control',
        what: 'The standard way to plan safe, collision-free motion for robot arms on ROS 2.',
        bestFor: 'ROS 2 developers building robot arms',
        tags: ['motion planning', 'ROS 2', 'arms'],
        language: 'C++',
      },
      {
        repo: 'ros-navigation/navigation2',
        name: 'Nav2',
        category: 'control',
        what: 'Gets mobile robots from A to B on ROS 2, with swappable planners.',
        bestFor: 'ROS 2 developers building mobile robots',
        tags: ['navigation', 'ROS 2', 'mobile'],
        language: 'C++',
      },
      {
        repo: 'stack-of-tasks/pinocchio',
        name: 'Pinocchio',
        category: 'control',
        what: 'A fast library for robot kinematics and dynamics, in C++ with Python bindings.',
        bestFor: 'Control and motion-planning engineers',
        tags: ['dynamics', 'kinematics', 'C++'],
        language: 'C++',
      },
      {
        repo: 'petercorke/robotics-toolbox-python',
        name: 'Robotics Toolbox for Python',
        category: 'learning',
        what: 'Peter Corke’s toolbox for robot kinematics, dynamics and trajectories.',
        bestFor: 'Robotics students and teachers',
        tags: ['education', 'kinematics'],
        language: 'Python',
      },
      {
        repo: 'AtsushiSakai/PythonRobotics',
        name: 'PythonRobotics',
        category: 'learning',
        what: 'Simple Python code and a free textbook for core robotics algorithms like SLAM and path planning.',
        bestFor: 'Learners who want algorithms explained in code',
        tags: ['algorithms', 'SLAM', 'path planning'],
        language: 'Python',
      },
    ],
  },
];

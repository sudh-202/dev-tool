/**
 * AI skills: installable skills, plugins and extensions for Claude, Codex and Gemini, shown at /ai-skills.
 * Every entry points at the skill's original public source (usually GitHub), never at a reseller page.
 *
 * Copy rules: `what` is one plain line written from the source README; `bestFor` names the audience.
 * `install` is only set when it is copied word for word from the source's own README.
 */
import type { Agent } from '@/components/skills/AgentMarks';

export const SKILL_CATEGORIES = {
  design: { label: 'Design', blurb: 'Interfaces, brands and design systems that do not look generated.' },
  creative: { label: 'Creative', blurb: 'Images, motion, video, sound and generative art.' },
  documents: { label: 'Documents', blurb: 'PDFs, Word, Excel and slides your agent can read and write.' },
  development: { label: 'Development', blurb: 'Plan, test, review and ship code with fewer surprises.' },
  security: { label: 'Security', blurb: 'Find the holes before someone else does.' },
  data: { label: 'Data', blurb: 'Query, clean, chart and explain data.' },
  finance: { label: 'Finance', blurb: 'Statements, reconciliations and the numbers behind them.' },
  marketing: { label: 'Marketing', blurb: 'SEO, content and campaigns in your own voice.' },
  productivity: { label: 'Productivity', blurb: 'Notes, tasks, research and writing, kept tidy.' },
  plugins: { label: 'Plugins', blurb: 'Bundles that add commands, skills and tools in one install.' },
  robotics: { label: 'Robotics', blurb: 'Robots, hardware and simulations an agent can drive.' },
} as const;

export type SkillCategory = keyof typeof SKILL_CATEGORIES;

export interface AiSkill {
  name: string;
  category: SkillCategory;
  what: string;
  bestFor: string;
  /** The original source: a GitHub folder or repo, or the publisher's own page. */
  url: string;
  /** "owner/repo" when the source is on GitHub. */
  repo: string | null;
  agents: Agent[];
  /** Published by Anthropic, OpenAI or Google. */
  official: boolean;
  publisher: string;
  install: string | null;
  /** One of the 14 designer skills from the X post that started this page. */
  fromPost?: boolean;
}

export interface SkillHowTo {
  agent: Agent;
  title: string;
  steps: string[];
  docsUrl: string;
}

export interface SkillSource {
  name: string;
  url: string;
  what: string;
  agent: Agent | 'all';
}

export const SKILL_HOWTO: SkillHowTo[] = [
  {
    "agent": "claude",
    "title": "Claude Code",
    "steps": [
      "Personal skill: put the folder at ~/.claude/skills/<skill-name>/SKILL.md (all your projects).",
      "Project skill: put it at .claude/skills/<skill-name>/SKILL.md and commit it.",
      "Plugin from the official marketplace: /plugin install <plugin>@claude-plugins-official",
      "Plugin from another marketplace: /plugin marketplace add <owner/repo>, then /plugin install <plugin>@<marketplace>",
      "From your shell: claude plugin install <plugin>@<marketplace>"
    ],
    "docsUrl": "https://code.claude.com/docs/en/plugins/install"
  },
  {
    "agent": "codex",
    "title": "Codex",
    "steps": [
      "Personal skill: put the folder in $HOME/.agents/skills.",
      "Repo skill: put it in .agents/skills (Codex scans from the working directory up to the repo root).",
      "Curated skill: run $skill-installer <name>, e.g. $skill-installer linear. Restart Codex if it doesn't appear.",
      "Plugin: in Codex CLI enter /plugins to open the plugin browser, install, then start a new session."
    ],
    "docsUrl": "https://developers.openai.com/codex/build-skills"
  },
  {
    "agent": "gemini",
    "title": "Gemini CLI",
    "steps": [
      "Extension: gemini extensions install <GitHub repo URL>, e.g. gemini extensions install https://github.com/gemini-cli-extensions/workspace",
      "List extensions: gemini extensions list (or /extensions list inside a session).",
      "Skill: gemini skills install https://github.com/user/repo.git (add --path for a subfolder, --scope workspace for project scope).",
      "Manual skill folders: ~/.gemini/skills/ (or ~/.agents/skills/) for user, .gemini/skills/ (or .agents/skills/) for workspace."
    ],
    "docsUrl": "https://geminicli.com/docs/extensions/"
  }
];
export const SKILL_SOURCES: SkillSource[] = [
  {
    "name": "Claude Code docs: Skills",
    "url": "https://code.claude.com/docs/en/skills",
    "what": "Official guide to where Claude Code skills live and how to write and install them.",
    "agent": "claude"
  },
  {
    "name": "Claude Code docs: Install plugins",
    "url": "https://code.claude.com/docs/en/plugins/install",
    "what": "Official guide to adding marketplaces and installing, updating and removing plugins.",
    "agent": "claude"
  },
  {
    "name": "Claude Marketplace",
    "url": "https://claude.com/marketplace",
    "what": "Anthropic's directory of partner-built plugins and connectors for Claude.",
    "agent": "claude"
  },
  {
    "name": "Codex docs: Build skills",
    "url": "https://developers.openai.com/codex/build-skills",
    "what": "Official OpenAI guide to Codex skill folders and the $skill-installer.",
    "agent": "codex"
  },
  {
    "name": "Codex docs: Plugins",
    "url": "https://developers.openai.com/codex/plugins",
    "what": "Official OpenAI guide to browsing and installing Codex plugins.",
    "agent": "codex"
  },
  {
    "name": "Gemini CLI docs: Extensions",
    "url": "https://geminicli.com/docs/extensions/",
    "what": "Official guide to installing and managing Gemini CLI extensions.",
    "agent": "gemini"
  },
  {
    "name": "Gemini CLI docs: Agent Skills",
    "url": "https://geminicli.com/docs/cli/skills/",
    "what": "Official guide to Agent Skills (SKILL.md) in Gemini CLI.",
    "agent": "gemini"
  },
  {
    "name": "Gemini CLI Extensions gallery",
    "url": "https://geminicli.com/extensions/",
    "what": "Searchable gallery of official and community Gemini CLI extensions.",
    "agent": "gemini"
  },
  {
    "name": "Agent Skills specification",
    "url": "https://agentskills.io",
    "what": "The open SKILL.md standard that Claude, Codex and Gemini CLI skills follow.",
    "agent": "all"
  },
  {
    "name": "skills.sh",
    "url": "https://skills.sh",
    "what": "Vercel's Agent Skills Directory: a leaderboard of skills you add with the `npx skills` CLI.",
    "agent": "all"
  },
  {
    "name": "SkillsMP",
    "url": "https://skillsmp.com",
    "what": "Community directory indexing open-source agent skills from GitHub for Claude Code, Codex and ChatGPT.",
    "agent": "all"
  },
  {
    "name": "Claude Marketplaces",
    "url": "https://claudemarketplaces.com",
    "what": "Independent directory of Claude Code skills, plugins and MCP servers (not affiliated with Anthropic).",
    "agent": "claude"
  }
];
export const AI_SKILLS: AiSkill[] = [
  {
    "name": "Canvas Design",
    "category": "design",
    "what": "Creates posters and static visual art as PNG or PDF, starting from a written design philosophy.",
    "bestFor": "Designers making posters and visuals",
    "url": "https://github.com/anthropics/skills/tree/main/skills/canvas-design",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills",
    "fromPost": true
  },
  {
    "name": "Frontend Design",
    "category": "design",
    "what": "Guidance for distinctive visual design when building or reshaping UI: aesthetic direction, typography.",
    "bestFor": "Anyone building UI with an agent",
    "url": "https://github.com/anthropics/skills/tree/main/skills/frontend-design",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills",
    "fromPost": true
  },
  {
    "name": "Brand Guidelines",
    "category": "design",
    "what": "Applies Anthropic's brand colours and typography to artifacts; a model for your own brand skill.",
    "bestFor": "Teams encoding a brand into a skill",
    "url": "https://github.com/anthropics/skills/tree/main/skills/brand-guidelines",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "Theme Factory",
    "category": "design",
    "what": "Styles slides, docs, reports and landing pages with 10 preset colour and font themes, or a new one.",
    "bestFor": "Quick consistent styling of outputs",
    "url": "https://github.com/anthropics/skills/tree/main/skills/theme-factory",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "Product Design",
    "category": "design",
    "what": "Turns early ideas into prototypes: confirms the brief, explores directions, audits and does image-to-code.",
    "bestFor": "Product designers prototyping ideas",
    "url": "https://github.com/openai/plugins/tree/main/plugins/product-design",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Stitch",
    "category": "design",
    "what": "Gemini CLI extension to browse Stitch projects, fetch screens and assets, and generate UI screens from text.",
    "bestFor": "Gemini CLI users designing app screens",
    "url": "https://github.com/gemini-cli-extensions/stitch",
    "repo": "gemini-cli-extensions/stitch",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/stitch --auto-update"
  },
  {
    "name": "Web Accessibility",
    "category": "design",
    "what": "Gemini CLI extension that audits a local web app with axe-core and tries to fix the violations.",
    "bestFor": "Fixing accessibility in web apps",
    "url": "https://github.com/gemini-cli-extensions/web-accessibility",
    "repo": "gemini-cli-extensions/web-accessibility",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/web-accessibility"
  },
  {
    "name": "Web Component Design",
    "category": "design",
    "what": "React, Vue and Svelte component patterns for building UI component libraries and design systems.",
    "bestFor": "Design-system and frontend teams",
    "url": "https://github.com/wshobson/agents/tree/main/plugins/ui-design/skills/web-component-design",
    "repo": "wshobson/agents",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "wshobson",
    "install": "/plugin marketplace add wshobson/agents\n/plugin install ui-design",
    "fromPost": true
  },
  {
    "name": "Iconsax Library",
    "category": "design",
    "what": "Guides use of the Iconsax icon set, and Iconsax AI, to keep icons consistent in UI work.",
    "bestFor": "UI designers picking an icon set",
    "url": "https://github.com/sickn33/agentic-awesome-skills/tree/main/skills/iconsax-library",
    "repo": "sickn33/agentic-awesome-skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "sickn33 (community)",
    "install": null,
    "fromPost": true
  },
  {
    "name": "Mobile Android Design",
    "category": "design",
    "what": "Material Design 3 and Jetpack Compose patterns for designing native Android app interfaces.",
    "bestFor": "Android app designers",
    "url": "https://github.com/wshobson/agents/tree/main/plugins/ui-design/skills/mobile-android-design",
    "repo": "wshobson/agents",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "wshobson",
    "install": "/plugin marketplace add wshobson/agents\n/plugin install ui-design",
    "fromPost": true
  },
  {
    "name": "Figma (MCP server and skills)",
    "category": "design",
    "what": "Figma's MCP server with skills for design-to-code, design systems, FigJam, slides and motion.",
    "bestFor": "Teams designing in Figma",
    "url": "https://github.com/figma/mcp-server-guide",
    "repo": "figma/mcp-server-guide",
    "agents": [
      "claude",
      "gemini"
    ],
    "official": false,
    "publisher": "Figma",
    "install": "claude plugin install figma@claude-plugins-official"
  },
  {
    "name": "Figma for Codex",
    "category": "design",
    "what": "Figma workflows for design implementation, Code Connect templates and design-system rule generation.",
    "bestFor": "Codex users working from Figma",
    "url": "https://github.com/openai/plugins/tree/main/plugins/figma",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": false,
    "publisher": "Figma",
    "install": null
  },
  {
    "name": "Canva for Codex",
    "category": "design",
    "what": "Create, edit, resize, translate and brand-check Canva designs from a Codex conversation.",
    "bestFor": "Canva users",
    "url": "https://github.com/openai/plugins/tree/main/plugins/canva",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": false,
    "publisher": "Canva",
    "install": null
  },
  {
    "name": "Web Design Guidelines",
    "category": "design",
    "what": "Reviews UI code for compliance with the Web Interface Guidelines: accessibility, UX and best practice.",
    "bestFor": "UI reviews before shipping",
    "url": "https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines",
    "repo": "vercel-labs/agent-skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "Vercel",
    "install": "npx skills add vercel-labs/agent-skills"
  },
  {
    "name": "UI UX Pro Max",
    "category": "design",
    "what": "UI/UX design guidance for web, mobile and desktop: styles, palettes, typography, components, reviews.",
    "bestFor": "Developers who want design guidance",
    "url": "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill",
    "repo": "nextlevelbuilder/ui-ux-pro-max-skill",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "nextlevelbuilder",
    "install": "/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill\n/plugin install ui-ux-pro-max@ui-ux-pro-max-skill"
  },
  {
    "name": "Algorithmic Art",
    "category": "creative",
    "what": "Creates generative art with p5.js using seeded randomness and interactive parameters.",
    "bestFor": "Generative and creative coders",
    "url": "https://github.com/anthropics/skills/tree/main/skills/algorithmic-art",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "Slack GIF Creator",
    "category": "creative",
    "what": "Makes animated GIFs sized for Slack, with validators and animation helpers.",
    "bestFor": "Teams making reaction GIFs",
    "url": "https://github.com/anthropics/skills/tree/main/skills/slack-gif-creator",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "Image Generation (Codex)",
    "category": "creative",
    "what": "Generates or edits raster images: photos, illustrations, textures, sprites, mockups and cutouts.",
    "bestFor": "Codex users who need images",
    "url": "https://github.com/openai/skills/tree/main/skills/.system/imagegen",
    "repo": "openai/skills",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Creative Production",
    "category": "creative",
    "what": "Campaign ideas, concept images, mood boards, ad directions, product shots and social posts.",
    "bestFor": "Marketers making visual assets",
    "url": "https://github.com/openai/plugins/tree/main/plugins/creative-production",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Game Studio",
    "category": "creative",
    "what": "Design, prototype and ship browser games with 2D and 3D workflows, asset pipelines and playtesting.",
    "bestFor": "Browser game makers",
    "url": "https://github.com/openai/plugins/tree/main/plugins/game-studio",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Nano Banana",
    "category": "creative",
    "what": "Gemini CLI extension for generating and editing images with Google's Nano Banana image models.",
    "bestFor": "Gemini CLI users who need images",
    "url": "https://github.com/gemini-cli-extensions/nanobanana",
    "repo": "gemini-cli-extensions/nanobanana",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/nanobanana"
  },
  {
    "name": "Remotion Best Practices",
    "category": "creative",
    "what": "Rules for making videos in React with Remotion; routes the agent to the more specific Remotion skills.",
    "bestFor": "Motion designers who code",
    "url": "https://github.com/remotion-dev/skills/tree/main/skills/remotion-best-practices",
    "repo": "remotion-dev/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Remotion",
    "install": "npx skills add remotion-dev/skills",
    "fromPost": true
  },
  {
    "name": "Adobe for Codex",
    "category": "creative",
    "what": "Batch-edit photos, retouch portraits, make mockups, social variations and quick video cuts.",
    "bestFor": "Photo and social media editing",
    "url": "https://github.com/openai/plugins/tree/main/plugins/adobe",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": false,
    "publisher": "Adobe",
    "install": null
  },
  {
    "name": "HyperFrames",
    "category": "creative",
    "what": "Write HTML, render video: compositions, GSAP animation, captions, voiceover and website-to-video.",
    "bestFor": "Making videos with code",
    "url": "https://github.com/heygen-com/hyperframes",
    "repo": "heygen-com/hyperframes",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "HeyGen",
    "install": "claude plugin marketplace add heygen-com/hyperframes\nclaude plugin install hyperframes@hyperframes"
  },
  {
    "name": "ElevenLabs Music",
    "category": "creative",
    "what": "Generates music with the ElevenLabs Music API: instrumentals, songs with lyrics, jingles.",
    "bestFor": "Adding music and audio to projects",
    "url": "https://github.com/elevenlabs/skills/tree/main/music",
    "repo": "elevenlabs/skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "ElevenLabs",
    "install": "npx skills add elevenlabs/skills"
  },
  {
    "name": "Three.js Skills",
    "category": "creative",
    "what": "Up-to-date three.js r186, React Three Fiber and drei knowledge so generated 3D code runs.",
    "bestFor": "3D on the web",
    "url": "https://github.com/CloudAI-X/threejs-skills",
    "repo": "CloudAI-X/threejs-skills",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "CloudAI-X",
    "install": "npx skills add cloudai-x/threejs-skills"
  },
  {
    "name": "Word (docx)",
    "category": "documents",
    "what": "Creates, reads and edits Word documents, including tracked changes, comments and formatting.",
    "bestFor": "Anyone producing Word documents",
    "url": "https://github.com/anthropics/skills/tree/main/skills/docx",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install document-skills@anthropic-agent-skills"
  },
  {
    "name": "PDF",
    "category": "documents",
    "what": "Reads, merges, splits, fills, watermarks and creates PDFs, including OCR of scanned pages.",
    "bestFor": "Working with PDF files",
    "url": "https://github.com/anthropics/skills/tree/main/skills/pdf",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install document-skills@anthropic-agent-skills"
  },
  {
    "name": "PowerPoint (pptx)",
    "category": "documents",
    "what": "Creates, reads and edits PowerPoint decks, layouts, templates and speaker notes.",
    "bestFor": "Building slide decks",
    "url": "https://github.com/anthropics/skills/tree/main/skills/pptx",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install document-skills@anthropic-agent-skills"
  },
  {
    "name": "Excel (xlsx)",
    "category": "documents",
    "what": "Creates, reads and edits spreadsheets: formulas, formatting, charts and data cleanup.",
    "bestFor": "Spreadsheet work",
    "url": "https://github.com/anthropics/skills/tree/main/skills/xlsx",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install document-skills@anthropic-agent-skills"
  },
  {
    "name": "Doc Co-authoring",
    "category": "documents",
    "what": "A structured workflow for co-writing docs, proposals, technical specs and decision docs.",
    "bestFor": "Writing specs and proposals",
    "url": "https://github.com/anthropics/skills/tree/main/skills/doc-coauthoring",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "Internal Comms",
    "category": "documents",
    "what": "Writes internal communications: status reports, leadership updates, newsletters, FAQs.",
    "bestFor": "Managers and team leads",
    "url": "https://github.com/anthropics/skills/tree/main/skills/internal-comms",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "PDF (Codex)",
    "category": "documents",
    "what": "Reads, creates and reviews PDFs, checking layout by rendering pages with Poppler.",
    "bestFor": "Codex users working with PDFs",
    "url": "https://github.com/openai/skills/tree/main/skills/.curated/pdf",
    "repo": "openai/skills",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Google Drive for Codex",
    "category": "documents",
    "what": "Works with Drive, Docs, Sheets and Slides from Codex, with a skill for each app.",
    "bestFor": "Teams on Google Workspace",
    "url": "https://github.com/openai/plugins/tree/main/plugins/google-drive",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Google Workspace",
    "category": "documents",
    "what": "Gemini CLI extension to work with Docs, Sheets, Slides, Gmail, Chat and Calendar from the terminal.",
    "bestFor": "Gemini CLI users on Google Workspace",
    "url": "https://github.com/gemini-cli-extensions/workspace",
    "repo": "gemini-cli-extensions/workspace",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/workspace"
  },
  {
    "name": "Markdown to EPUB",
    "category": "documents",
    "what": "Converts markdown documents and chat summaries into EPUB3 ebooks with chapters and a contents page.",
    "bestFor": "Turning notes into ebooks",
    "url": "https://github.com/smerchek/claude-epub-skill",
    "repo": "smerchek/claude-epub-skill",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "smerchek",
    "install": null
  },
  {
    "name": "Skill Creator",
    "category": "development",
    "what": "Creates, edits and tests skills, runs evals and tunes a skill's description so it triggers well.",
    "bestFor": "Anyone writing their own skills",
    "url": "https://github.com/anthropics/skills/tree/main/skills/skill-creator",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills",
    "fromPost": true
  },
  {
    "name": "MCP Builder",
    "category": "development",
    "what": "Guide to building MCP servers in Python (FastMCP) or TypeScript that connect LLMs to external APIs.",
    "bestFor": "Developers wiring AI to APIs",
    "url": "https://github.com/anthropics/skills/tree/main/skills/mcp-builder",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills\n/plugin install example-skills@anthropic-agent-skills",
    "fromPost": true
  },
  {
    "name": "Webapp Testing",
    "category": "development",
    "what": "Tests local web apps with Playwright: checks UI behavior, takes screenshots and reads browser logs.",
    "bestFor": "Frontend devs verifying UI changes",
    "url": "https://github.com/anthropics/skills/tree/main/skills/webapp-testing",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin install example-skills@anthropic-agent-skills"
  },
  {
    "name": "Code Review",
    "category": "development",
    "what": "Reviews pull requests with several parallel agents and confidence scoring to filter out false positives.",
    "bestFor": "Teams reviewing PRs",
    "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review",
    "repo": "anthropics/claude-plugins-official",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin install {plugin-name}@claude-plugins-official"
  },
  {
    "name": "Conductor",
    "category": "development",
    "what": "Spec-driven development: the agent writes a spec and plan before implementing features and fixes.",
    "bestFor": "Devs who want plan-before-code",
    "url": "https://github.com/gemini-cli-extensions/conductor",
    "repo": "gemini-cli-extensions/conductor",
    "agents": [
      "claude",
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "agy plugins install https://github.com/gemini-cli-extensions/conductor"
  },
  {
    "name": "Gemini CLI Code Review",
    "category": "development",
    "what": "Adds a command that analyzes code changes for code quality issues.",
    "bestFor": "Gemini CLI users reviewing diffs",
    "url": "https://github.com/gemini-cli-extensions/code-review",
    "repo": "gemini-cli-extensions/code-review",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/code-review"
  },
  {
    "name": "Flutter",
    "category": "development",
    "what": "Helps Gemini CLI create, build, test and run Flutter apps.",
    "bestFor": "Flutter and Dart mobile devs",
    "url": "https://github.com/gemini-cli-extensions/flutter",
    "repo": "gemini-cli-extensions/flutter",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/flutter.git --auto-update"
  },
  {
    "name": "Android Emulator QA",
    "category": "development",
    "what": "Validates Android feature flows in an emulator using adb input, UI-tree inspection, screenshots and logcat.",
    "bestFor": "Android app developers",
    "url": "https://github.com/openai/plugins/tree/main/plugins/test-android-apps/skills/android-emulator-qa",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "iOS Debugger Agent",
    "category": "development",
    "what": "Builds, runs and debugs iOS apps on Simulator with XcodeBuildMCP, including UI and logs.",
    "bestFor": "iOS / SwiftUI developers",
    "url": "https://github.com/openai/plugins/tree/main/plugins/build-ios-apps/skills/ios-debugger-agent",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Code Review and Quality",
    "category": "development",
    "what": "Multi-axis code review of a diff or pull request before it is merged.",
    "bestFor": "Developers reviewing pull requests",
    "url": "https://github.com/addyosmani/agent-skills/tree/main/skills/code-review-and-quality",
    "repo": "addyosmani/agent-skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "Addy Osmani",
    "install": "npx skills add addyosmani/agent-skills --skill code-review-and-quality",
    "fromPost": true
  },
  {
    "name": "Test-Driven Development",
    "category": "development",
    "what": "Makes the agent write a failing test first, then the code, for every feature or bugfix.",
    "bestFor": "Developers who want test-first discipline",
    "url": "https://github.com/obra/superpowers/tree/main/skills/test-driven-development",
    "repo": "obra/superpowers",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "obra",
    "install": "/plugin install superpowers@claude-plugins-official"
  },
  {
    "name": "Systematic Debugging",
    "category": "development",
    "what": "Root-cause-first debugging process to follow on any bug, test failure or unexpected behavior.",
    "bestFor": "Anyone chasing hard-to-pin bugs",
    "url": "https://github.com/obra/superpowers/tree/main/skills/systematic-debugging",
    "repo": "obra/superpowers",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "obra",
    "install": "/plugin install superpowers@claude-plugins-official"
  },
  {
    "name": "Property-Based Testing",
    "category": "development",
    "what": "Writes, reviews and triages property-based tests with Hypothesis, fast-check, proptest, Echidna or Medusa.",
    "bestFor": "Devs hardening code with generated tests",
    "url": "https://github.com/trailofbits/skills/tree/main/plugins/property-based-testing",
    "repo": "trailofbits/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Trail of Bits",
    "install": "/plugin marketplace add trailofbits/skills"
  },
  {
    "name": "Claude Security",
    "category": "security",
    "what": "Agents map your code, hunt for exploitable flaws, challenge each finding, and propose patches.",
    "bestFor": "Teams wanting an agentic vuln scan",
    "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-security",
    "repo": "anthropics/claude-plugins-official",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin install claude-security@claude-plugins-official"
  },
  {
    "name": "Security Guidance",
    "category": "security",
    "what": "Warns on risky edits and reviews diffs and commits for injection, XSS, SSRF, hardcoded secrets and more.",
    "bestFor": "Anyone shipping Claude-written code",
    "url": "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance",
    "repo": "anthropics/claude-plugins-official",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin install security-guidance@claude-plugins-official"
  },
  {
    "name": "Codex Security",
    "category": "security",
    "what": "Security scans, threat models, dependency-alert triage, finding validation and fix verification for Codex.",
    "bestFor": "Codex users auditing a codebase",
    "url": "https://github.com/openai/plugins/tree/main/plugins/codex-security",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Gemini CLI Security",
    "category": "security",
    "what": "Adds a command that analyzes code changes for security risks and vulnerabilities.",
    "bestFor": "PR security checks in Gemini CLI",
    "url": "https://github.com/gemini-cli-extensions/security",
    "repo": "gemini-cli-extensions/security",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/security"
  },
  {
    "name": "GCP Hardening Toolkit",
    "category": "security",
    "what": "Agent that audits a live Google Cloud environment and generates Terraform blueprints to fix security gaps.",
    "bestFor": "GCP platform and cloud security teams",
    "url": "https://github.com/GoogleCloudPlatform/gcp-hardening-toolkit",
    "repo": "GoogleCloudPlatform/gcp-hardening-toolkit",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "agy plugin install ./.agents/plugins/hardening-agent"
  },
  {
    "name": "Protocol Reverse Engineering",
    "category": "security",
    "what": "Network protocol reverse engineering: packet analysis, protocol dissection and documentation.",
    "bestFor": "Security researchers",
    "url": "https://github.com/wshobson/agents/tree/main/plugins/reverse-engineering/skills/protocol-reverse-engineering",
    "repo": "wshobson/agents",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "wshobson",
    "install": "/plugin marketplace add wshobson/agents\n/plugin install reverse-engineering",
    "fromPost": true
  },
  {
    "name": "Security and Hardening",
    "category": "security",
    "what": "Hardens code against vulnerabilities: input handling, auth, sessions and OWASP Top Ten checks.",
    "bestFor": "Developers shipping user-facing apps",
    "url": "https://github.com/addyosmani/agent-skills/tree/main/skills/security-and-hardening",
    "repo": "addyosmani/agent-skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "Addy Osmani",
    "install": "npx skills add addyosmani/agent-skills",
    "fromPost": true
  },
  {
    "name": "Static Analysis",
    "category": "security",
    "what": "Static analysis toolkit with CodeQL, Semgrep and SARIF parsing.",
    "bestFor": "AppSec engineers running scanners",
    "url": "https://github.com/trailofbits/skills/tree/main/plugins/static-analysis",
    "repo": "trailofbits/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Trail of Bits",
    "install": "/plugin marketplace add trailofbits/skills"
  },
  {
    "name": "Differential Review",
    "category": "security",
    "what": "Security-focused review of code changes, using git history for context.",
    "bestFor": "Security review of PRs and diffs",
    "url": "https://github.com/trailofbits/skills/tree/main/plugins/differential-review",
    "repo": "trailofbits/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Trail of Bits",
    "install": "/plugin marketplace add trailofbits/skills"
  },
  {
    "name": "Supply Chain Risk Auditor",
    "category": "security",
    "what": "Audits npm, PyPI and Go dependencies for advisories, abandoned upstreams and install scripts.",
    "bestFor": "Dependency audits",
    "url": "https://github.com/trailofbits/skills/tree/main/plugins/supply-chain-risk-auditor",
    "repo": "trailofbits/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Trail of Bits",
    "install": "/plugin marketplace add trailofbits/skills"
  },
  {
    "name": "Insecure Defaults",
    "category": "security",
    "what": "Audits a codebase for fail-open insecure defaults, with a verifier that tries to refute each candidate.",
    "bestFor": "Config and auth hardening reviews",
    "url": "https://github.com/trailofbits/skills/tree/main/plugins/insecure-defaults",
    "repo": "trailofbits/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Trail of Bits",
    "install": "/plugin marketplace add trailofbits/skills"
  },
  {
    "name": "Variant Analysis",
    "category": "security",
    "what": "Finds vulnerabilities similar to a known bug across codebases using pattern-based analysis.",
    "bestFor": "Auditors following up on a finding",
    "url": "https://github.com/trailofbits/skills/tree/main/plugins/variant-analysis",
    "repo": "trailofbits/skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Trail of Bits",
    "install": "/plugin marketplace add trailofbits/skills"
  },
  {
    "name": "Data Analyst Plugin",
    "category": "data",
    "what": "SQL across warehouse dialects, data exploration, visualization, dashboards and analysis validation.",
    "bestFor": "Analysts working in SQL warehouses",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/data",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install data@knowledge-work-plugins"
  },
  {
    "name": "Jupyter Notebooks (Codex)",
    "category": "data",
    "what": "Creates, edits or validates reproducible SQL or Python notebooks for reviewable analysis.",
    "bestFor": "Data scientists using notebooks",
    "url": "https://github.com/openai/plugins/tree/main/plugins/data-analytics/skills/jupyter-notebooks",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Build Web Data Visualization",
    "category": "data",
    "what": "Designs, builds, tests and exports web charts, maps and dashboards (D3, Canvas, React, WebGL).",
    "bestFor": "Engineers building chart UIs",
    "url": "https://github.com/openai/plugins/tree/main/plugins/build-web-data-visualization",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "BigQuery Data Analytics",
    "category": "data",
    "what": "Connects to BigQuery datasets to query and generate data insights in natural language.",
    "bestFor": "BigQuery users",
    "url": "https://github.com/GoogleCloudPlatform/bigquery-data-analytics-plugin",
    "repo": "GoogleCloudPlatform/bigquery-data-analytics-plugin",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "/plugin install bigquery-data-analytics@claude-plugins-official"
  },
  {
    "name": "Data Agent Kit",
    "category": "data",
    "what": "Connects your coding agent to 15+ Google Data Cloud services, including BigQuery, Spanner and AlloyDB.",
    "bestFor": "Data engineers on Google Cloud",
    "url": "https://github.com/GoogleCloudPlatform/data-agent-kit-plugin",
    "repo": "GoogleCloudPlatform/data-agent-kit-plugin",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "claude plugin install dak@dak-marketplace"
  },
  {
    "name": "Looker",
    "category": "data",
    "what": "Packages MCP Toolbox's Looker server so an agent can work with Looker and LookML.",
    "bestFor": "Looker / BI teams",
    "url": "https://github.com/GoogleCloudPlatform/looker-plugin",
    "repo": "GoogleCloudPlatform/looker-plugin",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "/plugin install looker@claude-plugins-official"
  },
  {
    "name": "PostgreSQL",
    "category": "data",
    "what": "Manages PostgreSQL databases, runs queries and explores schemas from the agent.",
    "bestFor": "Postgres users",
    "url": "https://github.com/GoogleCloudPlatform/postgres-plugin",
    "repo": "GoogleCloudPlatform/postgres-plugin",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/GoogleCloudPlatform/postgres-plugin"
  },
  {
    "name": "Data Commons",
    "category": "data",
    "what": "Queries public datasets from Data Commons in natural language to ground answers in real statistics.",
    "bestFor": "Researchers needing public stats",
    "url": "https://github.com/gemini-cli-extensions/datacommons",
    "repo": "gemini-cli-extensions/datacommons",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google",
    "install": "gemini extensions install https://github.com/gemini-cli-extensions/datacommons"
  },
  {
    "name": "Supabase Postgres Best Practices",
    "category": "data",
    "what": "Postgres best practices from Supabase: schema, indexes, RLS, migrations and query performance.",
    "bestFor": "Anyone working on a Postgres database",
    "url": "https://github.com/supabase/agent-skills/tree/main/skills/supabase-postgres-best-practices",
    "repo": "supabase/agent-skills",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "Supabase",
    "install": "npx skills add supabase/agent-skills --skill supabase-postgres-best-practices",
    "fromPost": true
  },
  {
    "name": "scikit-learn",
    "category": "data",
    "what": "Machine learning in Python: classification, regression, clustering, tuning, pipelines and evaluation.",
    "bestFor": "ML practitioners in Python",
    "url": "https://github.com/K-Dense-AI/scientific-agent-skills/tree/main/skills/scikit-learn",
    "repo": "K-Dense-AI/scientific-agent-skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "K-Dense AI",
    "install": "npx skills add K-Dense-AI/scientific-agent-skills"
  },
  {
    "name": "Account Reconciliation",
    "category": "finance",
    "what": "Reconciles GL balances against subledgers, bank statements or third-party data and sorts reconciling items.",
    "bestFor": "Accountants doing month-end recs",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/finance/skills/reconciliation",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install finance@knowledge-work-plugins"
  },
  {
    "name": "Variance Analysis",
    "category": "finance",
    "what": "Breaks budget-vs-actual and period-over-period variances into drivers with narrative and waterfall views.",
    "bestFor": "FP&A teams writing variance commentary",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/finance/skills/variance-analysis",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install finance@knowledge-work-plugins"
  },
  {
    "name": "Financial Statements",
    "category": "finance",
    "what": "Builds income statement, balance sheet and cash flow with period-over-period comparison and variance flags.",
    "bestFor": "Controllers preparing monthly or quarterly P&L",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/finance/skills/financial-statements",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install finance@knowledge-work-plugins"
  },
  {
    "name": "Journal Entry Prep",
    "category": "finance",
    "what": "Prepares journal entries with debits, credits and support for accruals, depreciation, payroll and rev rec.",
    "bestFor": "Accounting teams closing the books",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/finance/skills/journal-entry-prep",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install finance@knowledge-work-plugins"
  },
  {
    "name": "Month-End Close Management",
    "category": "finance",
    "what": "Plans the close calendar: sequences tasks and dependencies, tracks progress and flags blockers.",
    "bestFor": "Close managers and controllers",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/finance/skills/close-management",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install finance@knowledge-work-plugins"
  },
  {
    "name": "Cash Flow Snapshot",
    "category": "finance",
    "what": "Builds a 30/60/90-day cash flow forecast from your ledger, payment processor or a CSV, with risk flags.",
    "bestFor": "Small business owners",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/small-business/skills/cash-flow-snapshot",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install small-business@knowledge-work-plugins"
  },
  {
    "name": "Financial Analysis (core)",
    "category": "finance",
    "what": "Core financial-services plugin: comps, DCF, LBO and 3-statement models, deck QC, Excel audit, data connectors.",
    "bestFor": "Analysts in banking, research and PE",
    "url": "https://github.com/anthropics/financial-services/tree/main/plugins/vertical-plugins/financial-analysis",
    "repo": "anthropics/financial-services",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install financial-analysis@claude-for-financial-services"
  },
  {
    "name": "GL Reconciler agent",
    "category": "finance",
    "what": "Agent plugin that finds GL breaks, traces the root cause and routes them for sign-off.",
    "bestFor": "Fund admin and finance ops teams",
    "url": "https://github.com/anthropics/financial-services/tree/main/plugins/agent-plugins/gl-reconciler",
    "repo": "anthropics/financial-services",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install gl-reconciler@claude-for-financial-services"
  },
  {
    "name": "Equity Research",
    "category": "finance",
    "what": "Earnings notes, initiations, model updates, and thesis and catalyst tracking.",
    "bestFor": "Equity research analysts",
    "url": "https://github.com/anthropics/financial-services/tree/main/plugins/vertical-plugins/equity-research",
    "repo": "anthropics/financial-services",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install equity-research@claude-for-financial-services"
  },
  {
    "name": "Public Equity Investing",
    "category": "finance",
    "what": "Codex plugin for listed-company research: earnings, comps and DCF valuation, model updates, pitches, memos.",
    "bestFor": "Public equity PMs and analysts",
    "url": "https://github.com/openai/plugins/tree/main/plugins/public-equity-investing",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Finance Skills",
    "category": "finance",
    "what": "Community skills for market analysis via yfinance: valuation, earnings previews and recaps, options.",
    "bestFor": "Retail investors and market researchers",
    "url": "https://github.com/himself65/finance-skills",
    "repo": "himself65/finance-skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "himself65 (community)",
    "install": "npx skills add himself65/finance-skills --skill yfinance-data"
  },
  {
    "name": "SEO Audit",
    "category": "marketing",
    "what": "SEO audit: keyword research, on-page analysis, content gaps, technical checks and competitor comparison.",
    "bestFor": "Marketers checking a site's SEO health",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/marketing/skills/seo-audit",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install marketing@knowledge-work-plugins"
  },
  {
    "name": "Campaign Plan",
    "category": "marketing",
    "what": "Writes a campaign brief: objectives, audience, messaging, channel strategy, content calendar and metrics.",
    "bestFor": "Planning launches and lead-gen pushes",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/marketing/skills/campaign-plan",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install marketing@knowledge-work-plugins"
  },
  {
    "name": "Email Sequence",
    "category": "marketing",
    "what": "Designs multi-email sequences with full copy, timing, branching, exit conditions and benchmarks.",
    "bestFor": "Onboarding, nurture and win-back flows",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/marketing/skills/email-sequence",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install marketing@knowledge-work-plugins"
  },
  {
    "name": "Competitive Brief",
    "category": "marketing",
    "what": "Researches competitors and compares positioning and messaging, with content gaps, opportunities and threats.",
    "bestFor": "Battlecards and positioning work",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/marketing/skills/competitive-brief",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install marketing@knowledge-work-plugins"
  },
  {
    "name": "Marketing Performance Report",
    "category": "marketing",
    "what": "Builds a performance report with key metrics, trends, wins and misses, and prioritized next steps.",
    "bestFor": "Weekly or monthly channel reporting",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/marketing/skills/performance-report",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install marketing@knowledge-work-plugins"
  },
  {
    "name": "SEO & AI Visibility",
    "category": "marketing",
    "what": "Audits and fixes how a site is found in classic search and in AI assistant answers.",
    "bestFor": "Small business websites",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/small-business/skills/seo-ai-visibility",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install small-business@knowledge-work-plugins"
  },
  {
    "name": "Social Content Engine",
    "category": "marketing",
    "what": "Keeps a posting calendar, writes captions in your voice, makes Canva graphics, stages posts for approval.",
    "bestFor": "Owners running their own social",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/small-business/skills/social-content-engine",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install small-business@knowledge-work-plugins"
  },
  {
    "name": "OpenAI Ads Conversions",
    "category": "marketing",
    "what": "Adds OpenAI Ads Measurement Pixel and optional Conversions API tracking to a codebase.",
    "bestFor": "Devs setting up ad conversion tracking",
    "url": "https://github.com/openai/plugins/tree/main/plugins/openai-ads-conversions",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Claude SEO",
    "category": "marketing",
    "what": "SEO audit plugin: technical SEO, Core Web Vitals, E-E-A-T, schema, local and AI-search checks.",
    "bestFor": "Site owners and SEO marketers",
    "url": "https://github.com/AgriciDaniel/claude-seo",
    "repo": "AgriciDaniel/claude-seo",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "AgriciDaniel",
    "install": "/plugin marketplace add AgriciDaniel/claude-seo\n/plugin install claude-seo@agricidaniel-claude-seo",
    "fromPost": true
  },
  {
    "name": "Brand Voice",
    "category": "marketing",
    "what": "Finds your brand materials, generates voice guidelines from them, and applies them to new content.",
    "bestFor": "Teams keeping copy on-brand",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/partner-built/brand-voice",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "Tribe AI",
    "install": null
  },
  {
    "name": "Marketing Skills",
    "category": "marketing",
    "what": "50+ marketing skills: CRO, copywriting, SEO, AI SEO, ads, email, analytics, pricing and launch.",
    "bestFor": "Technical marketers and founders",
    "url": "https://github.com/coreyhaines31/marketingskills",
    "repo": "coreyhaines31/marketingskills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Corey Haines (community)",
    "install": "npx skills add coreyhaines31/marketingskills --all"
  },
  {
    "name": "Canva Skills",
    "category": "marketing",
    "what": "Create, edit, review, resize and brand-check Canva designs through the Canva connector.",
    "bestFor": "Teams producing social and brand assets",
    "url": "https://github.com/canva-sdks/canva-skills",
    "repo": "canva-sdks/canva-skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Canva",
    "install": "/plugin install canva@canva-skills"
  },
  {
    "name": "Task Management",
    "category": "productivity",
    "what": "Tracks your tasks and commitments in a shared TASKS.md file: add, complete and review.",
    "bestFor": "Lightweight personal task tracking",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/productivity/skills/task-management",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install productivity@knowledge-work-plugins"
  },
  {
    "name": "Memory Management",
    "category": "productivity",
    "what": "Two-tier memory (CLAUDE.md plus a memory folder) so Claude learns your shorthand, people and projects.",
    "bestFor": "Anyone tired of re-explaining context",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/productivity/skills/memory-management",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install productivity@knowledge-work-plugins"
  },
  {
    "name": "Enterprise Search",
    "category": "productivity",
    "what": "One query across email, chat, docs and wikis, plus daily or weekly digests of activity.",
    "bestFor": "Finding decisions across company tools",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/enterprise-search",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": null
  },
  {
    "name": "Inbox Manager",
    "category": "productivity",
    "what": "Sorts an inbox into a short ranked list, drafts replies in your voice and pulls out action items.",
    "bestFor": "Busy owners with full inboxes",
    "url": "https://github.com/anthropics/knowledge-work-plugins/tree/main/small-business/skills/inbox-manager",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin install small-business@knowledge-work-plugins"
  },
  {
    "name": "Google Calendar (Codex)",
    "category": "productivity",
    "what": "Connects Google Calendar for scheduling, availability, daily briefs and event management.",
    "bestFor": "Scheduling from Codex",
    "url": "https://github.com/openai/plugins/tree/main/plugins/google-calendar",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "n8n Workflow Patterns",
    "category": "productivity",
    "what": "Proven patterns for n8n workflows: webhooks, HTTP APIs, databases, AI agents and schedules.",
    "bestFor": "People automating with n8n",
    "url": "https://github.com/czlonkowski/n8n-skills/tree/main/skills/n8n-workflow-patterns",
    "repo": "czlonkowski/n8n-skills",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "czlonkowski",
    "install": "/plugin install czlonkowski/n8n-skills",
    "fromPost": true
  },
  {
    "name": "Notion Workspace Plugin",
    "category": "productivity",
    "what": "Bundles Notion skills with the Notion MCP server so Claude can search, read and update your workspace.",
    "bestFor": "Teams that live in Notion",
    "url": "https://github.com/makenotion/claude-code-notion-plugin",
    "repo": "makenotion/claude-code-notion-plugin",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "Notion",
    "install": "/plugin install notion-workspace-plugin@notion-plugin-marketplace"
  },
  {
    "name": "Notion Meeting Intelligence",
    "category": "productivity",
    "what": "Prepares meeting agendas and pre-reads using Notion context plus supplemental research.",
    "bestFor": "Meeting prep from Notion notes",
    "url": "https://github.com/openai/plugins/tree/main/plugins/notion/skills/notion-meeting-intelligence",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": false,
    "publisher": "Notion",
    "install": null
  },
  {
    "name": "Claude Plugins Official",
    "category": "plugins",
    "what": "Anthropic's own Claude Code plugins and the default claude-plugins-official marketplace.",
    "bestFor": "Starting point for Claude Code plugins",
    "url": "https://github.com/anthropics/claude-plugins-official",
    "repo": "anthropics/claude-plugins-official",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin install {plugin-name}@claude-plugins-official"
  },
  {
    "name": "Knowledge Work Plugins",
    "category": "plugins",
    "what": "Role plugins (finance, marketing, sales, legal, data, productivity and more) for Cowork and Claude Code.",
    "bestFor": "Non-engineering roles",
    "url": "https://github.com/anthropics/knowledge-work-plugins",
    "repo": "anthropics/knowledge-work-plugins",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin marketplace add anthropics/knowledge-work-plugins"
  },
  {
    "name": "Anthropic Agent Skills",
    "category": "plugins",
    "what": "Anthropic's example skills and the docx, pdf, pptx and xlsx document skills, as a plugin marketplace.",
    "bestFor": "Document work and skill examples",
    "url": "https://github.com/anthropics/skills",
    "repo": "anthropics/skills",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "/plugin marketplace add anthropics/skills"
  },
  {
    "name": "Claude for Financial Services",
    "category": "plugins",
    "what": "Agents, skills and data connectors for banking, equity research, PE and wealth management.",
    "bestFor": "Financial services firms",
    "url": "https://github.com/anthropics/financial-services",
    "repo": "anthropics/financial-services",
    "agents": [
      "claude"
    ],
    "official": true,
    "publisher": "Anthropic",
    "install": "claude plugin marketplace add anthropics/financial-services"
  },
  {
    "name": "OpenAI Plugins (Codex)",
    "category": "plugins",
    "what": "OpenAI's curated Codex plugin examples (Figma, Notion, Linear, Slack, Stripe and more) with skills and MCP.",
    "bestFor": "Codex users",
    "url": "https://github.com/openai/plugins",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": true,
    "publisher": "OpenAI",
    "install": null
  },
  {
    "name": "Superpowers",
    "category": "plugins",
    "what": "A software development method for coding agents built from composable skills (planning, TDD, debugging).",
    "bestFor": "Developers wanting a structured workflow",
    "url": "https://github.com/obra/superpowers",
    "repo": "obra/superpowers",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "Jesse Vincent (obra)",
    "install": "/plugin install superpowers@claude-plugins-official"
  },
  {
    "name": "Agents (wshobson)",
    "category": "plugins",
    "what": "Large community marketplace of plugins, agents, skills and commands for Claude Code, Codex and others.",
    "bestFor": "Developers wanting many dev plugins",
    "url": "https://github.com/wshobson/agents",
    "repo": "wshobson/agents",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "Seth Hobson (community)",
    "install": "/plugin marketplace add wshobson/agents"
  },
  {
    "name": "Claude Code Templates",
    "category": "plugins",
    "what": "Registry and CLI for Claude Code agents, commands, skills, hooks, MCPs and settings, browsable at aitmpl.com.",
    "bestFor": "Browsing and installing components",
    "url": "https://github.com/davila7/claude-code-templates",
    "repo": "davila7/claude-code-templates",
    "agents": [
      "claude"
    ],
    "official": false,
    "publisher": "davila7 (community)",
    "install": "npx claude-code-templates@latest"
  },
  {
    "name": "Robotics for Google Antigravity",
    "category": "robotics",
    "what": "Five plugins to build MuJoCo scenes, write robot controllers, plan arm motion and design printable parts.",
    "bestFor": "Sim-to-real robot arm projects",
    "url": "https://github.com/google-deepmind/robotics-antigravity-plugin",
    "repo": "google-deepmind/robotics-antigravity-plugin",
    "agents": [
      "gemini"
    ],
    "official": true,
    "publisher": "Google DeepMind",
    "install": "agy plugin install https://github.com/google-deepmind/robotics-antigravity-plugin"
  },
  {
    "name": "ROS 2 (Robotics Agent Skills)",
    "category": "robotics",
    "what": "Best practices and pitfalls for ROS 2 nodes, launch files, QoS, Nav2 and MoveIt2.",
    "bestFor": "ROS 2 developers",
    "url": "https://github.com/arpitg1304/robotics-agent-skills/tree/main/skills/ros2",
    "repo": "arpitg1304/robotics-agent-skills",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "arpitg1304",
    "install": "/plugin marketplace add arpitg1304/robotics-agent-skills"
  },
  {
    "name": "Robium",
    "category": "robotics",
    "what": "Field-tested robotics skills (ROS 2, Gazebo, MuJoCo, Isaac) plus runnable reference robot apps.",
    "bestFor": "Robotics devs starting from a working robot",
    "url": "https://github.com/robium-ai/robium",
    "repo": "robium-ai/robium",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "robium-ai",
    "install": "npx skills add robium-ai/robium"
  },
  {
    "name": "Open Robotics Plugin",
    "category": "robotics",
    "what": "MuJoCo simulation, perception, motion planning, sim-to-real checks and robot bring-up skills.",
    "bestFor": "Multi-agent robotics setups",
    "url": "https://github.com/eust-w/open-robotics-plugin",
    "repo": "eust-w/open-robotics-plugin",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "eust-w",
    "install": "python3 tools/orp.py install --target claude --scope user"
  },
  {
    "name": "Newton Physics (NVIDIA)",
    "category": "robotics",
    "what": "Installs and uses the Newton Python package to build physics simulations, pick solvers and fix failures.",
    "bestFor": "GPU physics / robot simulation",
    "url": "https://github.com/NVIDIA/skills/tree/main/skills/newton-usage",
    "repo": "NVIDIA/skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "NVIDIA",
    "install": "npx skills add nvidia/skills --agent claude-code"
  },
  {
    "name": "Jetson Diagnostic (NVIDIA)",
    "category": "robotics",
    "what": "Read-only Jetson health snapshot: memory, GPU, thermal, power, storage, services and top processes.",
    "bestFor": "Edge/embedded devs on Jetson",
    "url": "https://github.com/NVIDIA/skills/tree/main/skills/jetson-diagnostic",
    "repo": "NVIDIA/skills",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "NVIDIA",
    "install": "npx skills add nvidia/skills --agent claude-code"
  },
  {
    "name": "NVIDIA plugin for Codex",
    "category": "robotics",
    "what": "NVIDIA skills in the Codex marketplace for robotics, Physical AI, Omniverse and simulation workflows.",
    "bestFor": "Codex users on NVIDIA robotics stacks",
    "url": "https://github.com/openai/plugins/tree/main/plugins/nvidia",
    "repo": "openai/plugins",
    "agents": [
      "codex"
    ],
    "official": false,
    "publisher": "NVIDIA",
    "install": null
  },
  {
    "name": "ESP32 Workbench",
    "category": "robotics",
    "what": "Hardware-aware skills and tools for AI-assisted ESP32 firmware development.",
    "bestFor": "ESP32 / IoT firmware developers",
    "url": "https://github.com/agodianel/esp32-claude-workbench",
    "repo": "agodianel/esp32-claude-workbench",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "agodianel",
    "install": "/plugin marketplace add agodianel/esp32-claude-workbench"
  },
  {
    "name": "ROS MCP Server",
    "category": "robotics",
    "what": "MCP server connecting LLMs to ROS robots for two-way control, with no changes to robot code.",
    "bestFor": "Driving real or simulated ROS robots",
    "url": "https://github.com/robotmcp/ros-mcp-server",
    "repo": "robotmcp/ros-mcp-server",
    "agents": [
      "claude",
      "codex",
      "gemini"
    ],
    "official": false,
    "publisher": "robotmcp",
    "install": "claude mcp add ros-mcp -- uvx ros-mcp --transport=stdio"
  },
  {
    "name": "ROS2 MCP",
    "category": "robotics",
    "what": "MCP server to list, subscribe, publish and call ROS 2 topics, services and actions on a live robot.",
    "bestFor": "ROS 2 robot inspection",
    "url": "https://github.com/wise-vision/ros2_mcp",
    "repo": "wise-vision/ros2_mcp",
    "agents": [
      "claude",
      "codex"
    ],
    "official": false,
    "publisher": "WiseVision",
    "install": "claude mcp add ros2 -- docker run -i --rm -e ROS2_MCP_READONLY=1 wisevision/ros2_mcp:jazzy"
  }
];

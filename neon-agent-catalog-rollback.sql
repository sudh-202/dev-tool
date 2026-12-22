-- Undoes the text changes made by neon-agent-catalog.sql: puts the old descriptions and tags back
-- from the private copy public_tools_backup_20261222.
-- Made by scripts/build-facts-sql.mjs. Run it in the Neon SQL Editor. Safe to run again.
-- A description or tag list you changed yourself after that file ran is left alone.
-- The new columns stay, because the website works with or without them.
-- Running neon-agent-catalog.sql again does not bring the new text back by itself; see the end of this file.

BEGIN;

SET LOCAL lock_timeout = '10s';

WITH written (url, new_description, new_tags) AS (
  VALUES
  ('https://opendesignmd.com/', 'A free library of DESIGN.md files written from real websites. Give one to Claude, Codex or another AI coding agent so it follows that design style.', ARRAY['design.md', 'ai agents', 'design systems', 'style guides', 'inspiration']::TEXT[]),
  ('https://www.aiformortals.co/', 'A free weekday newsletter that explains new AI models, tools and news in plain English, with practical ways to use them at work and at home.', ARRAY['ai', 'newsletter', 'news', 'learning']::TEXT[]),
  ('https://peerlist.io/', NULL, ARRAY['portfolio', 'developers', 'networking', 'jobs', 'community']::TEXT[]),
  ('https://www.photopea.com/', 'A photo editor that runs in the browser and works like Photoshop. It opens PSD, RAW and many other formats, with layers, masks and AI background removal.', ARRAY['photo editor', 'image editing', 'psd', 'background removal', 'browser']::TEXT[]),
  ('https://unsloth.ai/', 'An open-source framework for running and training LLMs on your own hardware. Its README says fine-tuning is about 2x faster with 70% less VRAM.', ARRAY['llm', 'fine-tuning', 'open source', 'python', 'gpu']::TEXT[]),
  ('https://motionsites.ai/', 'A library of website templates, sections and animated backgrounds made as AI prompts with code. Copy one into Claude, Lovable or Cursor to build the page.', ARRAY['Code Generation', 'Frontend Development', 'Developer Tools', 'website templates', 'ai prompts', 'animated backgrounds']::TEXT[]),
  ('https://stripe.com', NULL, ARRAY['payments', 'billing', 'subscriptions', 'api']::TEXT[]),
  ('https://tweakcn.com/', 'A visual theme editor for shadcn/ui. Change colours, fonts and layout, start from a preset, then copy the Tailwind CSS theme code.', ARRAY['shadcn', 'theme editor', 'tailwind', 'colours', 'design tokens']::TEXT[]),
  ('https://free-for.dev/', NULL, ARRAY['free tier', 'saas', 'hosting', 'developer resources']::TEXT[]),
  ('https://github.com/Shubhamsaboo/awesome-llm-apps', 'An open-source collection of more than 100 AI agent, agent skill and RAG example apps built with Gemini, OpenAI, Claude and open models, ready to clone and change.', ARRAY['llm', 'ai agents', 'rag', 'open source', 'templates']::TEXT[]),
  ('https://freeapi.app/', NULL, ARRAY['api', 'learning', 'backend', 'open source', 'mock data']::TEXT[]),
  ('https://www.originkit.dev/', 'Animated components, sections and templates for websites. Copy the code or use them in Framer.', ARRAY['animation', 'components', 'backgrounds', 'framer', 'text effects']::TEXT[]),
  ('https://evilcharts.com/', 'Animated, interactive chart components for React. Built on Recharts and Apache ECharts and styled for shadcn/ui, ready to copy and paste.', ARRAY['charts', 'react', 'shadcn', 'recharts', 'data visualisation']::TEXT[]),
  ('https://transitions.dev/', NULL, ARRAY['transitions', 'animation', 'css', 'motion', 'ai skill']::TEXT[]),
  ('https://bencho.dev/', 'A library of interactive React components and micro-interactions that you or your AI agent can drop into any project.', ARRAY['react', 'micro-interactions', 'components', 'animation', 'mcp']::TEXT[]),
  ('https://shaders.paper.design/', NULL, ARRAY['shaders', 'webgl', 'backgrounds', 'gradients', 'react']::TEXT[]),
  ('https://www.hover.dev/', 'Interactive, animated UI components and templates for React, Tailwind CSS and Motion (Framer Motion). Copy and paste them into your code.', ARRAY['react', 'tailwind', 'framer motion', 'animation', 'components']::TEXT[]),
  ('https://orbui.dev/', NULL, ARRAY['ai chat', 'react', 'motion', 'voice', 'orbs']::TEXT[]),
  ('https://awesmos.com/', NULL, ARRAY['react', 'animation', 'ai prompts', 'hero sections', 'shaders']::TEXT[]),
  ('https://www.untitledui.com/logos', 'A page of free logos for made-up companies, in SVG and Figma, to use as placeholders. Untitled UI also makes a Figma UI kit and React components.', ARRAY['placeholder logos', 'ui kit', 'figma', 'react', 'components']::TEXT[]),
  ('https://xkiro.com/', 'The home of xKCode by xKiro, a coding agent for Windows, macOS and Linux that gives you Claude, GPT and many other models on one plan, plus an OpenAI and Anthropic compatible API.', '{}'::TEXT[]),
  ('https://labs.google/fx/tools/flow', 'Google''s AI creative studio for making and editing videos and images from text prompts and reference images, using its Gemini Omni, Veo and Nano Banana models.', '{}'::TEXT[]),
  ('https://digen.ai/en/explore', 'An AI video generator that turns text or images into short videos, with lip-synced avatars, image generation, music, sound effects and video upscaling.', ARRAY['ai video', 'video generation', 'image to video', 'lip sync']::TEXT[]),
  ('https://chat.deepseek.com/', 'DeepSeek''s AI chat assistant, powered by its own models, for questions, writing, coding and reasoning. The same models are available through a paid API.', ARRAY['ai chat', 'llm', 'coding', 'api']::TEXT[]),
  ('https://qwen.ai/home', NULL, ARRAY['ai chat', 'llm', 'api', 'image generation']::TEXT[]),
  ('https://noiz.ai/', 'An AI voice tool for text to speech, voice cloning, voice design and multilingual dubbing, with control over emotion and an API for developers.', ARRAY['text to speech', 'voice cloning', 'ai', 'audio', 'dubbing']::TEXT[]),
  ('https://notion.so', 'A workspace for notes, docs, wikis, projects and databases, for one person or a whole team.', '{}'::TEXT[]),
  ('https://foodpharmer.health/', NULL, ARRAY['food', 'health', 'nutrition', 'recommendations']::TEXT[]),
  ('https://logoipsum.com/', 'Free placeholder logos to use in designs and mockups until you have the real ones. Copy or download them as SVG or PNG.', ARRAY['placeholder logos', 'svg', 'mockups', 'logo', 'design assets']::TEXT[]),
  ('https://ahrefs.com/keyword-generator/?country=us&input=inspect%20my%20pc%20online', NULL, ARRAY['seo', 'keywords', 'marketing', 'search']::TEXT[]),
  ('https://instantdomainsearch.com/', NULL, ARRAY['domains', 'search', 'naming', 'tools']::TEXT[]),
  ('https://getdesign.md/', 'A collection of DESIGN.md files that describe the design systems of well-known websites. Add one to your project so an AI coding agent builds in that style.', ARRAY['design.md', 'ai agents', 'design systems', 'templates', 'style guides']::TEXT[]),
  ('https://github.com/Lombiq/Tailwind-Agent-Skills', 'An agent skill that gives AI coding agents the Tailwind CSS v4 docs and a list of common mistakes, so they write correct v4 classes.', ARRAY['tailwind', 'agent skill', 'css', 'ai agents', 'docs']::TEXT[]),
  ('https://shipfa.st/tools/logo-fast', NULL, ARRAY['logo maker', 'icons', 'branding', 'startup', 'generator']::TEXT[]),
  ('https://realfavicongenerator.net/', NULL, ARRAY['favicon', 'icons', 'generator', 'html', 'website tools']::TEXT[]),
  ('https://flowstep.ai/#top', 'Flowstep is an AI design canvas. Describe a screen or flow, edit the design it makes, then export it to Figma or React code.', ARRAY['ai design', 'ui generator', 'wireframes', 'figma', 'prototyping']::TEXT[]),
  ('https://bgbye.io/image', 'Removes the background from images and videos with AI. Compare the results of several models and export with transparency.', ARRAY['background removal', 'images', 'video', 'transparent png', 'ai']::TEXT[]),
  ('https://kiro.dev/', NULL, ARRAY['ai coding', 'ide', 'cli', 'agents']::TEXT[]),
  ('https://opencode.ai/', 'An open-source AI coding agent for the terminal, desktop and web. Start with its free models or connect any of more than 200 model providers.', ARRAY['ai coding', 'cli', 'open source', 'agents']::TEXT[]),
  ('https://www.docker.com', 'A platform for building, sharing and running apps in containers, so they work the same on every machine. It also offers sandboxes for running AI agents safely.', '{}'::TEXT[]),
  ('https://arcjet.com/', 'A security platform for apps and AI agents. It adds bot protection, rate limiting, prompt injection detection and sensitive data checks through SDKs for JavaScript, Python and Go.', ARRAY['security', 'bot protection', 'rate limiting', 'ai agents']::TEXT[]),
  ('https://www.coderabbit.ai', 'An AI code review tool that comments on pull requests, explains changes, suggests fixes and flags security issues. It also works in the IDE and the command line.', ARRAY['coding standards', 'code review', 'pull requests', 'security']::TEXT[]),
  ('https://labs.google/fx/tools/whisk', 'A Google Labs experiment for making images by using other images as the prompt for the subject, scene and style. The link now opens Google Flow.', ARRAY['ai', 'image generation', 'google labs', 'creative']::TEXT[]),
  ('https://ezgif.com/video-to-jpg', NULL, ARRAY['video', 'gif', 'converter', 'images']::TEXT[]),
  ('https://labs.google.com/pomelli/', 'A Google Labs AI tool for small businesses. It reads your website to learn your brand, then suggests campaigns and makes on-brand social posts and marketing images.', ARRAY['marketing', 'ai', 'social media', 'branding', 'google labs']::TEXT[]),
  ('https://www.cult-ui.com/', 'Free, open-source animated components for React that drop into any shadcn/ui project, from hero sections and cards to device mockups and AI inputs.', ARRAY['shadcn', 'react', 'animation', 'components', 'ai chat']::TEXT[]),
  ('https://smoothui.dev/', 'Animated React components, page blocks and templates built with Motion and Tailwind CSS. They work with shadcn/ui.', '{}'::TEXT[]),
  ('https://kokonutui.com/', 'Open-source React components for AI chat and agent screens, plus inputs, cards and buttons. Install them with the shadcn CLI.', '{}'::TEXT[]),
  ('https://lmarena.ai/', 'Arena (formerly LMArena) lets you chat with leading AI models side by side and vote for the better answer. The votes rank the models on public leaderboards.', ARRAY['ai models', 'leaderboard', 'comparison', 'chat', 'llm']::TEXT[]),
  ('https://landonorris.com/', 'The official website of Formula 1 driver Lando Norris. Listed here as an example of a highly animated, interactive site.', ARRAY['inspiration', 'animated website', 'portfolio', 'interactive']::TEXT[]),
  ('https://spark.thedigitalpanda.com/', 'The Spark, a scrolling story by The Digital Panda that shows what web-based storytelling can do. An inspiration site, best seen on a laptop with headphones.', ARRAY['inspiration', 'storytelling', 'scroll animation', 'interactive']::TEXT[]),
  ('https://ui.aceternity.com/', 'Copy-paste React components, page blocks and landing page templates built with Tailwind CSS and Motion. Works with shadcn/ui.', ARRAY['react', 'tailwind', 'motion', 'animation', 'landing pages']::TEXT[]),
  ('https://jsmastery.com/video-kit/b1c5f555-3b36-4d94-a607-164649ce0a41', 'A free kit for the JS Mastery video that builds a Nike-style online shop with Devin AI. It includes the source code, Figma design and assets.', ARRAY['tutorial', 'ecommerce', 'source code', 'figma', 'devin ai']::TEXT[]),
  ('https://tailark.com/', NULL, ARRAY['shadcn', 'tailwind', 'marketing blocks', 'landing pages', 'react']::TEXT[]),
  ('https://academy.baddecisions.studio/courses/the-ultimate-unreal-engine-course1/lectures/61397351', 'A paid Unreal Engine course from Bad Decisions Studio for beginners and professionals. It covers scenes, characters and environments, and how to make cinematic shots.', ARRAY['unreal engine', 'course', '3d', 'cinematics']::TEXT[]),
  ('https://gameloot.in/', 'An online shop in India for buying and selling new and used game consoles, video games, PC parts and accessories, with console repairs.', ARRAY['gaming', 'shop', 'consoles', 'india']::TEXT[]),
  ('https://gamerplanet.in/', 'An online shop in India where you can rent or buy PS5, PS4 and PC games, or pay for a subscription.', ARRAY['gaming', 'shop', 'game rental', 'india']::TEXT[]),
  ('https://skiper-ui.com', 'Uncommon animated components for React and Next.js, such as scroll effects, preloaders, carousels and navbars. Install them with the shadcn CLI.', ARRAY['Developer tool', 'react', 'animation', 'components']::TEXT[]),
  ('https://polyhaven.com/', NULL, ARRAY['3d', 'textures', 'hdri', 'models', 'free assets']::TEXT[]),
  ('https://scooboo.in/collections/arpits-brand-page', 'An online shop in India for stationery, art supplies, craft materials and desk tools.', '{}'::TEXT[]),
  ('https://actorcore.reallusion.com', 'An asset store with motion capture animations, rigged 3D characters and props for games, film and architecture. They work with Unreal, Unity, Blender, Omniverse and iClone.', '{}'::TEXT[]),
  ('https://www.notion.com/', 'A workspace for notes, docs, wikis, projects and databases, for one person or a whole team.', ARRAY['docs', 'notes', 'productivity', 'project management']::TEXT[]),
  ('https://bolt.new/', 'An AI builder that makes websites, apps and prototypes from a chat, then hosts them. You can also start from a Figma design or a GitHub repo.', ARRAY['open source', 'ai app builder', 'website builder', 'prototyping']::TEXT[]),
  ('https://readdy.ai/', 'An AI website builder. Describe the site you want and it builds and hosts it, then helps with bookings, payments, SEO and social posts.', ARRAY['AI', 'Deployment', 'website builder', 'seo', 'small business']::TEXT[]),
  ('https://www.meshy.ai/', 'An AI tool that turns text prompts and images into 3D models for games, AR and 3D printing. It has plugins for Unity, Blender and Maya, and an API.', ARRAY['3d models', 'ai', 'text to 3d', 'image to 3d', 'game assets']::TEXT[]),
  ('https://gamma.app/', 'An AI tool for making presentations, websites and documents from a prompt, with no design or coding skills needed.', ARRAY['docs app', 'presentations', 'ai', 'websites']::TEXT[]),
  ('https://www.burocratik.com/', 'The website of Büro (Bürocratik), a branding and digital design studio. It is useful as design inspiration and for its case studies.', ARRAY['design studio', 'branding', 'inspiration']::TEXT[]),
  ('https://www.unicorn.studio/', 'Unicorn Studio is a no-code design tool for WebGL effects and interactive motion graphics. Publish them live to a website or export images and video.', ARRAY['developer tool', 'webgl', 'motion graphics', 'no-code']::TEXT[]),
  ('https://pageflows.com/', 'Page Flows is a library of user flows and screens from real apps. Use it to see how known products handle onboarding and other steps. It also collects the emails those apps send.', ARRAY['user flows', 'ux research', 'inspiration']::TEXT[]),
  ('https://www.fab.com', 'A marketplace from Epic Games for 3D models, environments, materials, animations, audio, VFX and plugins, for Unreal Engine, Unity and other tools.', ARRAY['3d assets', 'marketplace', 'unreal engine']::TEXT[]),
  ('https://bolt.domains/?feature=hackathon_2025', NULL, ARRAY['domain registration', 'free domain', 'bolt', 'hackathon', 'website tools', 'pro plan', 'custom domain']::TEXT[]),
  ('https://www.postman.com/', 'A platform for designing, testing, documenting and monitoring APIs, with mock servers and shared workspaces for teams.', ARRAY['API', 'Testing', 'REST', 'HTTP', 'api documentation', 'mock servers']::TEXT[]),
  ('https://21st.dev/home', NULL, ARRAY['API', 'React', 'Tailwind CSS', 'Radix UI', 'UI Components', 'Open Source', 'Component Library', 'Web Development', 'Frontend Development', 'Reusable Components', 'Design System', 'Minimalist UI', 'Modern UI']::TEXT[]),
  ('https://platform.tavus.io/', 'A platform for building real-time AI video agents that can see, hear and talk with people face to face, through an API or a no-code builder.', ARRAY['AI', 'Video', 'Fullstack', 'AI Video Generation', 'Voice Cloning', 'Facial Replication', 'Lip-Syncing', 'Machine Learning', 'Video Automation', 'Software as a Service (SaaS)', 'conversational video', 'ai avatars', 'video agents']::TEXT[]),
  ('https://uimovement.com/', 'UI Movement now redirects to Page Flows, a paid library of user flows, screens and emails from real apps.', '{}'::TEXT[])
),
plan AS (
  SELECT p.id, b.description AS old_description, b.tags AS old_tags,
    w.new_description IS NOT NULL AND p.description = w.new_description
      AND b.description IS DISTINCT FROM w.new_description AS reset_description,
    cardinality(w.new_tags) > 0 AND p.tags = w.new_tags
      AND b.tags IS DISTINCT FROM w.new_tags AS reset_tags
  FROM public.public_tools p
  JOIN public.public_tools_backup_20261222 b ON b.id = p.id
  JOIN written w ON w.url = b.url
)
UPDATE public.public_tools t SET
  description = CASE WHEN n.reset_description THEN n.old_description ELSE t.description END,
  tags        = CASE WHEN n.reset_tags THEN n.old_tags ELSE t.tags END,
  updated_at  = NOW()
FROM plan n
WHERE t.id = n.id AND (n.reset_description OR n.reset_tags);

COMMIT;

-- Check. Rows that still differ from the copy are ones you edited yourself.
SELECT
  COUNT(*) FILTER (WHERE p.description IS DISTINCT FROM b.description) AS descriptions_still_different,
  COUNT(*) FILTER (WHERE p.tags IS DISTINCT FROM b.tags) AS tags_still_different
FROM public.public_tools p
JOIN public.public_tools_backup_20261222 b ON b.id = p.id;

-- Optional, only if you want to apply neon-agent-catalog.sql again after this. Remove the "-- " in front
-- of the two lines, run them, then run that file. It also resets details you changed by hand
-- (use cases, price, licence, install line) on those tools.
-- UPDATE public.public_tools SET checked_at = NULL WHERE id IN (SELECT id FROM public.public_tools_backup_20261222 WHERE filled_on IS NOT NULL);
-- UPDATE public.public_tools_backup_20261222 SET filled_on = NULL;

-- Optional, only if you also want the new columns gone. This deletes the facts in them for good.
-- If you may want to run neon-agent-catalog.sql again one day, run the two UPDATE lines above first,
-- before these. Without them that file adds the columns back but leaves them empty, because the
-- private copy still says the tools were filled in.
-- Remove the "-- " in front of the lines, run them, then refresh the Data API schema cache
-- (Neon Console -> Postgres database -> Data API -> "Refresh schema cache").
-- ALTER TABLE public.public_tools
--   DROP COLUMN IF EXISTS use_cases, DROP COLUMN IF EXISTS component_types, DROP COLUMN IF EXISTS pricing,
--   DROP COLUMN IF EXISTS pricing_note, DROP COLUMN IF EXISTS license, DROP COLUMN IF EXISTS install,
--   DROP COLUMN IF EXISTS source_url, DROP COLUMN IF EXISTS checked_at;
-- ALTER TABLE public.github_picks
--   DROP COLUMN IF EXISTS license, DROP COLUMN IF EXISTS use_cases, DROP COLUMN IF EXISTS install,
--   DROP COLUMN IF EXISTS checked_at;

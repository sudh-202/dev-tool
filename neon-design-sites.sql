-- Adds 16 design resources (from @aymenpursue's "If you design with AI, save this" post) to the shared catalog,
-- and fills in empty tags on two that were already there (boardui, Mobbin).
-- Run in the Neon SQL Editor on the production project, after neon-public-tools.sql. Safe to re-run:
-- a site is skipped when the catalog already has the same host (ignoring www and paths).
-- Only name, url, description, category and tags are written. No private ids.

WITH new_tools (title, url, description, category, tags) AS (
  VALUES
  ('HorizonX', 'https://horizonx.so', 'A library of UI kits, animated shader backgrounds, textures, mockups and React components, made to drop into projects built with AI coding tools.', 'Design', ARRAY['ui kits','shaders','mockups','react components','figma']),
  ('Inspora', 'https://inspora.design', 'A curated archive of recent visual design work: websites, logos and app icons, with credit to the creators and a way to save references.', 'Design', ARRAY['inspiration','websites','logos','app icons']),
  ('Modulify templates', 'https://modulify.ai/templates', 'Free website templates made with the Modulify AI builder. Preview a design, then clone it into your own dashboard as a starting point.', 'Design', ARRAY['templates','website builder','free','ai']),
  ('Motionin', 'https://motionin.design', 'A collection of interactive, cursor-responsive web sections. Each one comes with a prompt you paste into an AI model to build it into your own site.', 'Design', ARRAY['animation','web sections','prompts','interactive','ai']),
  ('Iconly', 'https://iconly.design', 'A searchable gallery of more than 2,600 app, game and web app icons for inspiration, filterable by category, style and colour.', 'Design', ARRAY['icons','app icons','inspiration','ui']),
  ('Font In Logo', 'https://fontinlogo.com', 'Look up which typeface a famous brand uses in its logo, from Nike to Tesla, so you can identify or match the font.', 'Design', ARRAY['fonts','logos','typography','branding']),
  ('on.design', 'https://on.design', 'A gallery of design work from around the web, ranked by the design community, with designer profiles and collections.', 'Design', ARRAY['inspiration','gallery','community','portfolio']),
  ('Recent', 'https://recent.design', 'A feed of fresh design inspiration: websites, branding, motion, OG images, app screenshots and icons, plus design resources and jobs.', 'Design', ARRAY['inspiration','websites','branding','motion','resources']),
  ('60fps', 'https://60fps.design', 'Recorded UI animations from well-made iOS apps, broken down frame by frame so you can see how the best apps move.', 'Design', ARRAY['animation','mobile ui','ios','micro-interactions']),
  ('Footer', 'https://footer.design', 'A gallery of website footer designs you can browse and sort by type and style, for when you are stuck on the bottom of a page.', 'Design', ARRAY['inspiration','footers','web design','gallery']),
  ('Backgrounds Supply', 'https://backgrounds.supply', 'Handcrafted and AI-generated backgrounds, wallpapers and gradients to use in apps, designs and client projects.', 'Design', ARRAY['backgrounds','gradients','wallpapers','assets']),
  ('posts.design', 'https://posts.design', 'A browsable collection of thousands of real social media posts from well-known brands, covering launches, hiring, events, X headers and OG images.', 'Design', ARRAY['inspiration','social media','branding','og images']),
  ('beUI', 'https://beui.dev', 'Free, open-source animated components for React, Next.js and React Native, built on Framer Motion, Tailwind and Reanimated and installed with the shadcn CLI.', 'Design', ARRAY['react','animation','components','tailwind','open source']),
  ('Wonderlist', 'https://wonderlist.design', 'A set of 127 premium website designs in Figma, across SaaS, agency, portfolio and consulting styles, ready to adapt for a client or your own site.', 'Design', ARRAY['figma','templates','website design','saas']),
  ('Logo To Use', 'https://logotouse.com', 'A collection of premium company logos, in colour and with or without text, editable in Figma and ready for mockups, themes and templates.', 'Design', ARRAY['logos','figma','mockups','assets']),
  ('Paper Animation', 'https://paperanimation.ai', 'Upload an image, pick the object, and get a paper-style animation (folds, newspaper highlights, magazine letters) to drop into a video.', 'Design', ARRAY['animation','video','ai','content creation'])
)
INSERT INTO public.public_tools (title, url, description, category, tags)
SELECT n.title, n.url, n.description, n.category, n.tags
FROM new_tools n
WHERE NOT EXISTS (
  SELECT 1 FROM public.public_tools p
  WHERE lower(split_part(regexp_replace(p.url, '^https?://(www\.)?', ''), '/', 1))
      = lower(split_part(regexp_replace(n.url, '^https?://(www\.)?', ''), '/', 1))
)
ON CONFLICT (url) DO NOTHING;

-- Tags for the two that were already in the catalog (only where tags are empty).
UPDATE public.public_tools SET tags = ARRAY['react','components','design system','charts'], updated_at = NOW()
WHERE url IN ('https://www.boardui.com/', 'https://www.boardui.com') AND COALESCE(cardinality(tags), 0) = 0;

UPDATE public.public_tools SET tags = ARRAY['inspiration','mobile ui','app screens','ux'], updated_at = NOW()
WHERE url IN ('https://mobbin.com/', 'https://mobbin.com') AND COALESCE(cardinality(tags), 0) = 0;

-- Check: should list 18 rows.
SELECT title, url, category, tags FROM public.public_tools
WHERE lower(split_part(regexp_replace(url, '^https?://(www\.)?', ''), '/', 1)) IN (
  'horizonx.so','inspora.design','modulify.ai','motionin.design','iconly.design','fontinlogo.com','on.design',
  'recent.design','60fps.design','footer.design','boardui.com','backgrounds.supply','posts.design','beui.dev',
  'wonderlist.design','mobbin.com','logotouse.com','paperanimation.ai')
ORDER BY title;

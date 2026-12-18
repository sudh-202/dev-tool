---
name: design-library
description: Pick real UI component libraries and design sources instead of writing generic UI. Use whenever asked to build or restyle a website, landing page, dashboard, app screen or component, or when the user asks which UI library, animation kit or design system to use. Filters a curated catalog, lets the user choose, then reads the chosen site's own docs and registry before writing code.
---

# Design Library

Generic output happens when UI is written from memory. This skill makes you choose a real component source first, read what that source actually ships, install from it, and only then compose the page.

The catalog is `/library/index.json` on the same host that served this file. Each source has: `id`, `name`, `kind`, `tags`, `frameworks`, `bestFor`, `avoid`, `install`, and the endpoints you can read (`llmsTxt`, `llmsFullTxt`, `registryIndex`, `registryItem`).

## Tools

If the `design-library` MCP server is connected, use it. It reads the sites live and only talks to hosts in the catalog.

| Tool | Use |
|------|-----|
| `list_sources` | Filter by `kind`, `tag`, `framework`, `query` |
| `get_source` | Full entry for one source |
| `search_registry` | Find a component by keyword across sources |
| `get_component` | Pull a component's source and dependencies from a registry |
| `fetch_docs` | Read `llms`, `llms-full`, `registry-index` or a `page` from the site |
| `list_registries` | Search the live shadcn directory of community registries |

Without MCP, fetch `/library/index.json` and then the `llmsTxt` / `registryItem` URLs from the entry directly.

## Workflow

1. **Read the brief.** Note the product type (app, marketing, dashboard), framework and styling already in the repo (check `package.json`, `components.json`, Tailwind config). Do not introduce a second component system into a project that already has one unless the user asks.
2. **Filter.** Call `list_sources` with the matching `kind`/`tag`/`framework`. For something niche (pricing tables, AI chat, charts, auth screens) also call `list_registries`.
3. **Let the user choose.** Present 2-3 sources, each with one line on what it is best for and one on its trade-off (`bestFor` / `avoid`). Ask which to use. Do not pick silently when two are close. If the user already named a source, skip this step.
4. **Read the source.** `fetch_docs` with `what: "llms"` for the doc index, then the specific pages you need. Use `search_registry` and `get_component` for exact component code and dependencies. Never guess a component's props or file layout.
5. **Install, do not retype.** Use the source's `install` command (for shadcn-style registries `npx shadcn@latest add <url-or-name>`). Then edit the installed files to fit the product.
6. **Compose with restraint.** Apply the rules below.
7. **Say what you used.** End with the sources and components used so the user can find them again.

## Rules that keep it from looking generated

- One source sets the system (spacing, radius, type, colour). A second source may add a single signature element, such as one animated hero or one background, never several.
- Use at most one focal animation per screen. Motion should explain, not decorate.
- Pick a deliberate type pairing and a real palette from the project's tokens. Do not leave library defaults untouched: change radius, accent colour and font to match the product.
- No stock gradients-on-everything, no three identical feature cards with icons, no lorem ipsum or placeholder avatars. Write real copy for the product.
- Respect the existing theme and dark mode. Check contrast and keyboard focus on anything you install.
- Prefer composing installed components over writing new ones; when something is missing, search registries before writing it.

## When a site has no machine-readable docs

Some sources have `llmsTxt: null`. Use `fetch_docs` with `what: "page"` and a path, or open the page, and say you are working from rendered docs.

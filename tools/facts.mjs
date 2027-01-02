// Reads every count used in the film out of the site's own source. Usage: node tools/facts.mjs <path to the dev-tool checkout>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = process.argv[2]; if (!root) { console.error('Usage: node tools/facts.mjs <dev-tool checkout>'); process.exit(1); }
const load = (f) => import(pathToFileURL(path.join(root, 'src', f)).href);
const m = await load('lib/models3d.ts'), g = await load('data/githubPicks.ts'), a = await load('lib/animationCatalog.ts');
const h = await load('lib/hyper3dClips.ts'), mi = await load('lib/motionIndex.ts'), at = await load('data/skillAtlas.ts'), s = await load('data/aiSkills.ts');
const se = await load('lib/search.ts');
const models = JSON.parse(fs.readFileSync(path.join(root, 'src/data/models3d.json'), 'utf8'));
const by = (l, f) => l.reduce((o, x) => ((o[f(x)] = (o[f(x)] ?? 0) + 1), o), {});
const uniq = new Map(g.GITHUB_COLLECTIONS.flatMap((c) => c.repos).map((r) => [r.repo.toLowerCase(), r]));
const clips3d = h.HYPER3D_CLIPS.filter(([id]) => mi.MOTION[id]).length;
console.log(JSON.stringify({
  models: { total: models.length, category: by(models, (x) => x.category), animated: models.filter((x) => x.clips).length, rigged: models.filter((x) => x.rigged).length, textured: models.filter((x) => x.textured).length, clips: models.reduce((n, x) => n + x.clips, 0), credited: models.filter((x) => x.credit).length, nc: models.filter((x) => x.credit && m.isNonCommercial(x.credit)).map((x) => x.id), licences: by(models.filter((x) => x.credit), (x) => x.credit.licence) },
  github: { builtIn: uniq.size, collections: g.GITHUB_COLLECTIONS.map((c) => [c.id, c.title, c.repos.length, c.added, c.source.author]), category: by([...uniq.values()], (x) => x.category), withInstall: [...uniq.values()].filter((x) => x.install).length },
  animations: { cc0: a.ANIMATION_CARDS.length, hyper: h.HYPER3D_CLIPS.length, clips3d, download3d: clips3d + a.ANIMATION_CARDS.length, total: h.HYPER3D_CLIPS.length + a.ANIMATION_CARDS.length },
  skills: { builtIn: s.AI_SKILLS.length, guides: at.ENTRIES.length, fields: at.FIELDS.length, category: by(s.AI_SKILLS, (x) => x.category), agents: by(s.AI_SKILLS.flatMap((x) => x.agents), (x) => x), sources: s.SKILL_SOURCES.length },
}, null, 1));
if (process.argv[3]) { const f = m.filtersFrom(new URLSearchParams(process.argv[3])); const o = m.featuredOrder(models); console.log(m.inCategory(m.matchModels(o, f), f.category).slice(0, 16).map((x) => x.id)); }

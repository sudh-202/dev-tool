// Top skills from skills.sh (Vercel's Agent Skills directory), for the AI skills page.
//
// All-time leaderboard only: the trending and hot views are currently filled with mirror sites.
// First choice is skills.sh's API, which accepts this project's Vercel OIDC token (needs OIDC
// Federation on for the project). If that is off or fails, it reads the leaderboard skills.sh
// already embeds in its public home page.
//
// Vercel's CDN caches each answer for 6 hours and serves a stale copy for a day while it
// refreshes, so skills.sh sees a handful of requests a day however many people open the page.

// Keep GitHub repos (owner/repo). Skills served from other domains include mirror sites that
// copy popular skills and pad the trending list.
const isGithub = (source) => /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(source || '') && !source.split('/')[0].includes('.');

async function fromApi(limit, token) {
  const r = await fetch(`https://skills.sh/api/v1/skills?view=all-time&per_page=${limit * 2}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!r.ok) throw new Error(`api ${r.status}`);
  const body = await r.json();
  return (body.data || [])
    .filter((s) => isGithub(s.source))
    .slice(0, limit)
    .map((s) => ({
    id: s.id,
    skill: s.slug,
    name: s.name,
    source: s.source,
    installs: s.installs,
    url: s.url || `https://skills.sh/${s.id}`,
    official: null,
  }));
}

// The page streams its data as React Server Component chunks: JSON strings pushed onto
// self.__next_f. The leaderboard is the first "initialSkills" array in them.
async function fromPage(limit) {
  const r = await fetch('https://skills.sh/', {
    headers: { 'User-Agent': 'devtools-hub (+https://allinonedevtools.vercel.app)', Accept: 'text/html' },
  });
  if (!r.ok) throw new Error(`page ${r.status}`);
  const html = await r.text();
  let text = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)) {
    try {
      text += JSON.parse(`"${m[1]}"`);
    } catch {
      // skip a chunk that does not decode
    }
  }
  const start = text.indexOf('"initialSkills":[');
  if (start < 0) throw new Error('no leaderboard');
  const out = [];
  const re = /\{"source":"([^"]+)","skillId":"([^"]+)","name":"([^"]+)","installs":(\d+)([^{}]*)\}/g;
  re.lastIndex = start;
  let m;
  while ((m = re.exec(text)) && out.length < limit) {
    const [, source, skillId, name, installs, rest] = m;
    if (!isGithub(source)) continue;
    out.push({
      id: `${source}/${skillId}`,
      skill: skillId,
      name,
      source,
      installs: Number(installs),
      url: `https://skills.sh/${source}/${skillId}`,
      official: rest.includes('"isOfficial":true'),
    });
  }
  if (!out.length) throw new Error('empty leaderboard');
  return out;
}

export default async function handler(req, res) {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 40);
  const token = req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;

  let skills = null;
  let via = 'api';
  if (token) {
    try {
      skills = await fromApi(limit, token);
    } catch {
      skills = null;
    }
  }
  if (!skills) {
    via = 'page';
    try {
      skills = await fromPage(limit);
    } catch {
      res.setHeader('Cache-Control', 'public, s-maxage=600');
      return res.status(502).json({ error: 'unavailable' });
    }
  }

  res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
  return res.status(200).json({ via, fetchedAt: new Date().toISOString(), skills });
}

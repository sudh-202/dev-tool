import { useEffect, useMemo, useState } from 'react';
import type { PostgrestClient } from '@supabase/postgrest-js';
import { neon, neonPublic } from '@/integrations/neon/client';
import type { Agent } from '@/components/skills/AgentMarks';
import { AI_SKILLS, SKILL_CATEGORIES, type AiSkill, type SkillCategory } from '@/data/aiSkills';
import { linkKey, parseRepo, repoFromLink, safeHttps } from '@/lib/links';
import { AlreadyPublicError } from '@/lib/submissions';

// ai_skills (neon-ai-skills.sql) is not in the generated types.
const pub = neonPublic as unknown as PostgrestClient;
const db = neon as unknown as PostgrestClient;

// ---------------------------------------------------------------------------------------------
// skills.sh all-time leaderboard, through our own /api/skills-sh (CDN-cached for 6 hours), and
// cached again in the browser for 6 hours.
// ---------------------------------------------------------------------------------------------

export interface SkillsShSkill {
  id: string;
  skill: string;
  name: string;
  source: string;
  installs: number;
  url: string;
  official: boolean | null;
}

const SH_KEY = 'skills-sh-v2';
const SH_TTL = 6 * 60 * 60_000;

const readSh = (): { at: number; skills: SkillsShSkill[] } | null => {
  try {
    return JSON.parse(localStorage.getItem(SH_KEY) || 'null');
  } catch {
    return null;
  }
};

/** The 20 most installed skills on skills.sh. null while loading; [] when it could not load. */
export const useSkillsSh = () => {
  const [skills, setSkills] = useState<SkillsShSkill[] | null>(() => readSh()?.skills ?? null);

  useEffect(() => {
    const hit = readSh();
    if (hit && Date.now() - hit.at < SH_TTL) return;
    let live = true;
    fetch('/api/skills-sh?limit=20')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((body: { skills: SkillsShSkill[] }) => {
        if (!live || !Array.isArray(body.skills)) return;
        setSkills(body.skills);
        localStorage.setItem(SH_KEY, JSON.stringify({ at: Date.now(), skills: body.skills }));
      })
      .catch(() => live && !hit && setSkills([]));
    return () => {
      live = false;
    };
  }, []);

  return skills;
};

// ---------------------------------------------------------------------------------------------
// Skills the owner adds by hand. Read with the anonymous token. The browser keeps
// the last list for a quick first paint and asks for a new one on each page load, at most once a minute.
// ---------------------------------------------------------------------------------------------

export interface AiSkillRow {
  id: string;
  name: string;
  category: string;
  what: string;
  best_for: string;
  url: string;
  repo: string | null;
  agents: string[];
  publisher: string;
  install: string | null;
  official: boolean;
  created_at: string;
}

const CUSTOM_KEY = 'ai-skills-db-v1';
const REFRESH_AFTER = 60_000;
/** Sent after this browser adds or removes a skill, so open lists load it straight away. */
export const SKILLS_CHANGED_EVENT = 'devtools:ai-skills-changed';

const readCustom = (): { at: number; rows: AiSkillRow[] } | null => {
  try {
    const hit = JSON.parse(localStorage.getItem(CUSTOM_KEY) || 'null');
    return Array.isArray(hit?.rows) ? hit : null;
  } catch {
    return null;
  }
};
const writeCustom = (at: number, rows: AiSkillRow[]) => {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify({ at, rows }));
  } catch {
    /* no cache, no problem */
  }
};
/** The list is out of date, but stays on screen until the new one is in. */
const changed = () => {
  writeCustom(0, readCustom()?.rows ?? []);
  window.dispatchEvent(new Event(SKILLS_CHANGED_EVENT));
};

/** The added skills. Asks the database at most once a minute; a failed request keeps the last list. */
export const fetchCustomSkills = async (force = false): Promise<AiSkillRow[]> => {
  const hit = readCustom();
  if (!force && hit && Date.now() - hit.at < REFRESH_AFTER) return hit.rows;
  const { data, error } = await pub.from('ai_skills').select('*').order('created_at', { ascending: true });
  if (error) {
    if (hit) return hit.rows;
    throw error;
  }
  const rows = (data as AiSkillRow[]) || [];
  writeCustom(Date.now(), rows);
  return rows;
};

const AGENTS: Agent[] = ['claude', 'codex', 'gemini'];

type SkillFields = Pick<AiSkillRow, 'name' | 'category' | 'what' | 'best_for' | 'url' | 'repo' | 'agents' | 'publisher' | 'install'> & { official?: boolean };

export const toAiSkill = (r: SkillFields): AiSkill => {
  // Older rows can hold a whole link here; the page needs "owner/name".
  const repo = parseRepo(r.repo) ?? repoFromLink(r.url);
  return {
    name: r.name,
    category: (r.category in SKILL_CATEGORIES ? r.category : 'development') as SkillCategory,
    what: r.what,
    bestFor: r.best_for || 'Anyone using this agent',
    url: r.url,
    repo,
    agents: AGENTS.filter((a) => r.agents?.includes(a)),
    official: !!r.official,
    publisher: r.publisher || repo?.split('/')[0] || 'Community',
    install: r.install,
  };
};

export const useCustomSkills = () => {
  const [rows, setRows] = useState<AiSkillRow[]>(() => readCustom()?.rows ?? []);
  useEffect(() => {
    let live = true;
    const load = (force: boolean) =>
      fetchCustomSkills(force)
        .then((r) => live && setRows(r))
        .catch(() => {
          // Table not created yet or offline: show the built-in list only.
        });
    const reload = () => void load(true);
    void load(false);
    window.addEventListener(SKILLS_CHANGED_EVENT, reload);
    return () => {
      live = false;
      window.removeEventListener(SKILLS_CHANGED_EVENT, reload);
    };
  }, []);
  return useMemo(() => rows.map(toAiSkill).filter((s) => s.agents.length > 0 && safeHttps(s.url)), [rows]);
};

/** True when everyone already sees this skill link. */
export const isPublicSkill = async (url: string): Promise<boolean> => {
  const key = linkKey(url);
  return AI_SKILLS.some((s) => linkKey(s.url) === key) || (await fetchCustomSkills(true)).some((r) => linkKey(r.url) === key);
};

export const addCustomSkill = async (row: Omit<AiSkillRow, 'id' | 'created_at'>) => {
  const { error } = await db.from('ai_skills').insert(row);
  if (error) {
    if (error.code === '23505') throw new AlreadyPublicError('That skill link is already on the page.');
    throw error;
  }
  changed();
};

export const deleteCustomSkill = async (id: string) => {
  const { error } = await db.from('ai_skills').delete().eq('id', id);
  if (error) throw error;
  changed();
};

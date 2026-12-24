// Plain helpers with no imports, so tests/*.test.mjs can load this file directly.

/** The link when it is a normal https page, otherwise null. Links people type are only ever used through this. */
export const safeHttps = (input: string | null | undefined): string | null => {
  const text = (input ?? '').trim();
  if (!/^https:\/\//i.test(text) || /\s/.test(text)) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
};

/**
 * A link as typed, with https:// put in front when it has none ("figma.com/file" works as typed).
 * Only text that starts like a host name is touched, so "javascript:", "data:" and the rest stay as they are and get refused.
 */
export const withHttps = (input: string | null | undefined): string => {
  const text = (input ?? '').trim();
  return /^(?:[\p{L}\p{N}-]+\.)+(?:\p{L}{2,}|xn--[a-z0-9-]+)(?::\d{1,5})?(?:[/?#]\S*)?$/iu.test(text) ? `https://${text}` : text;
};

/** The web address to save for a typed link (http or https only), or null when it is not one. */
export const webLink = (input: string | null | undefined): string | null => {
  const url = withHttps(input);
  if (!/^https?:\/\/[^\s/]/i.test(url)) return null;
  try {
    new URL(url);
    return url;
  } catch {
    return null;
  }
};

// First path parts on github.com that are GitHub's own pages, not people or teams.
const NOT_OWNERS = new Set([
  'about', 'apps', 'collections', 'contact', 'customer-stories', 'explore', 'features', 'issues', 'login', 'marketplace',
  'new', 'notifications', 'orgs', 'pricing', 'pulls', 'search', 'security', 'settings', 'site', 'sponsors', 'stars', 'topics', 'trending', 'users',
]);

/** "owner/repo" from "owner/repo" or any link into that repo on github.com. Null for anything else. */
export const parseRepo = (input: string | null | undefined): string | null => {
  const path = (input ?? '')
    .trim()
    .replace(/^git@github\.com:/i, 'github.com/')
    .replace(/^(?:git\+)?(?:https?|ssh|git):\/\/(?:git@)?/i, '')
    .replace(/^www\./i, '')
    .replace(/[?#].*$/, '');
  const onGithub = /^github\.com\//i.test(path);
  const parts = path.replace(/^github\.com\//i, '').split('/').filter(Boolean);
  // Without github.com in front, only exactly "owner/repo" counts.
  if (parts.length < 2 || (!onGithub && parts.length > 2)) return null;
  const [owner, rest] = parts;
  const repo = rest.replace(/\.git$/i, '');
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,38}$/.test(owner) || !/^[A-Za-z0-9._-]{1,100}$/.test(repo) || /^\.+$/.test(repo)) return null;
  if (NOT_OWNERS.has(owner.toLowerCase())) return null;
  return `${owner}/${repo}`;
};

/** "owner/repo" only when the text is a github.com link (not a bare "a/b"). */
export const repoFromLink = (input: string | null | undefined): string | null =>
  /github\.com[/:]/i.test(input ?? '') ? parseRepo(input) : null;

/** Same page, whatever the letter case, "www." or closing slash. */
export const linkKey = (url: string | null | undefined): string =>
  (url ?? '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[/#?]+$/, '');

// Reads one typed line such as "Add Notion: https://notion.so for docs" into the add-tool form's fields.
// No "@/" imports, so tests/*.test.mjs can load this file directly.
import { withHttps } from './links.ts';

export interface ParsedTool {
  name: string;
  url: string;
  description: string;
  tags: string[];
  email?: string;
}

const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i;
// A full link, or a bare host such as "excalidraw.com/app". File names ("vite.config.js") are not links.
const LINK = /https?:\/\/[^\s<>()[\]]+|(?<![\w@.-])(?:[a-z0-9-]+\.)+(?!(?:js|ts|jsx|tsx|json|md|css|html|py|txt)\b)[a-z]{2,}(?![\w-])(?:\/[^\s<>()[\]]*)?/i;
const TAGS = /\b(ai|api|dev|design|productivity|docs|planning|frontend|backend|database|deployment|monitoring|analytics|testing|ci\/cd|cloud|docker|kubernetes|react|vue|angular|nodejs|python|javascript|typescript)\b/g;

/** Punctuation left over where the link or the name was cut out. Ends like "." and "!" stay. */
const tidy = (s: string) =>
  s.replace(/\(\s*\)|\[\s*\]|<\s*>/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:;,|–—)\]>-]+|[\s:;,|–—([<-]+$/g, '');
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const isName = (s: string) => !!s && s.split(' ').length <= 4 && s.length <= 40;

export const parseSmartInput = (input: string): ParsedTool => {
  const email = input.match(EMAIL)?.[0];
  let text = (email ? input.replace(email, ' ') : input).trim().replace(/^(?:please\s+)?add\s+/i, '');
  const link = text.match(LINK)?.[0].replace(/[.,;:!?'"]+$/, '') ?? '';
  const url = link ? withHttps(link) : '';

  let name = '';
  let description = '';
  if (link) {
    const at = text.indexOf(link);
    const before = tidy(text.slice(0, at));
    const after = tidy(text.slice(at + link.length).replace(/^[.!?]+(?=\s|$)/, ''));
    if (isName(before)) {
      name = before;
      description = after;
    } else {
      // A whole sentence in front of the link is description, not a name.
      description = [before, after].filter(Boolean).join(' ');
      try {
        name = capital(new URL(url).hostname.replace(/^www\./, '').split('.')[0]);
      } catch {
        name = '';
      }
    }
  } else {
    text = tidy(text);
    // "Name: what it is", otherwise the first word is the name.
    const parts = text.match(/^(.+?)\s*(?::|\s[–—-]\s)\s*(.+)$/);
    if (parts && isName(parts[1])) [, name, description] = parts;
    else {
      const [first = '', ...rest] = text.split(' ');
      name = tidy(first);
      description = tidy(rest.join(' '));
    }
  }

  return {
    name: name || 'New Tool',
    url,
    description: capital(description),
    tags: [...new Set(input.toLowerCase().match(TAGS) ?? [])],
    ...(email && { email }),
  };
};

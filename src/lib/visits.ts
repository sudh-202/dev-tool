import { Tool } from '@/types';

// Visit counts for tools that live in the shared catalog. Those rows are read-only for
// everyone but the admin, so each browser keeps its own counts to drive "Most used".
const KEY = 'dt-visits';
type Visits = Record<string, { count: number; last: string }>;

const read = (): Visits => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Visits;
  } catch {
    return {};
  }
};

export const recordVisit = (id: string) => {
  const visits = read();
  const prev = visits[id] || { count: 0, last: '' };
  visits[id] = { count: prev.count + 1, last: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(visits));
};

export const applyVisits = (tools: Tool[], isShared: (id: string) => boolean): Tool[] => {
  const visits = read();
  return tools.map((tool) => {
    const v = isShared(tool.id) ? visits[tool.id] : undefined;
    return v ? { ...tool, usageCount: v.count, lastUsed: new Date(v.last) } : tool;
  });
};

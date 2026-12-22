export type ToolPricing = 'free' | 'freemium' | 'paid' | 'unknown';

/** Facts about a shared tool that AI agents filter on (columns added by neon-agent-catalog.sql). */
export interface ToolDetails {
  useCases: string[];
  componentTypes: string[];
  pricing: ToolPricing;
  pricingNote: string | null;
  license: string | null;
  install: string | null;
  sourceUrl: string | null;
  /** ISO date (YYYY-MM-DD). */
  checkedAt: string | null;
}

export interface Tool {
  id: string;
  name: string;
  url: string;
  description?: string;
  tags: string[];
  categories: string[];
  category?: string;
  isPinned: boolean;
  isFavorite: boolean;
  favicon?: string;
  createdAt: Date;
  updatedAt: Date;
  email?: string;
  apiKey?: string;
  notes?: string;
  lastUsed?: Date;
  usageCount?: number;
  /** Comes from the shared catalog (visible to everyone, read-only unless you own it). */
  isShared?: boolean;
  /** Owner only: this tool also exists in the shared catalog. */
  isPublished?: boolean;
  /** Shared tools only, and only once the database has the agent columns. */
  details?: ToolDetails;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  toolCount: number;
}

export interface DashboardConfig {
  prompt: string;
  categories: Category[];
  createdAt: Date;
}

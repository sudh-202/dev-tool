// Every category, and each special view, has its own address so it can be bookmarked and shared.
export const categorySlug = (name: string) =>
  name.trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'other';

const SPECIAL: Record<string, string> = {
  all: '/',
  favorites: '/favorites',
  pinned: '/favorites',
  'recently-used': '/recent',
  categories: '/categories',
};

/** The path for a view: "all", "favorites", "recently-used", "categories" or a category name. */
export const pathForCategory = (view: string) => SPECIAL[view] ?? `/category/${categorySlug(view)}`;

/** The view for a path, given the category names that exist. */
export const viewForPath = (pathname: string, names: string[]): string => {
  if (pathname === '/favorites') return 'favorites';
  if (pathname === '/recent') return 'recently-used';
  if (pathname === '/categories') return 'categories';
  const m = pathname.match(/^\/category\/([^/]+)/);
  if (m) {
    const slug = decodeURIComponent(m[1]);
    return names.find((n) => categorySlug(n) === slug) ?? slug;
  }
  return 'all';
};

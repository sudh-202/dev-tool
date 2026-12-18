// Kept free of other app imports so the Neon client can use it without an import cycle.
type ClerkGlobal = {
  loaded?: boolean;
  user?: { id: string } | null;
  session?: { getToken: () => Promise<string | null> } | null;
};

export const getClerk = (): ClerkGlobal | undefined =>
  (window as unknown as { Clerk?: ClerkGlobal }).Clerk;

// ClerkProvider loads Clerk asynchronously, so a Data API call fired during the first
// render has to wait for it instead of failing as "not signed in".
export const waitForClerk = async (timeoutMs = 8000): Promise<ClerkGlobal | undefined> => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const clerk = getClerk();
    if (clerk?.loaded) return clerk;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return getClerk();
};

export const getClerkToken = async (): Promise<string | null> => {
  const clerk = await waitForClerk();
  return (await clerk?.session?.getToken()) ?? null;
};

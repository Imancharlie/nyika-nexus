import { dehydrate, hydrate, type QueryClient } from "@tanstack/react-query";

/**
 * The last answers, kept on this phone, so a page opens at once with what we knew and then updates itself.
 * Only the signed-in person's own lists are kept, and logging out wipes them.
 */
const KEY = "agrimika_cache_v1";
const USER = "agrimika_user";
const WEEK = 7 * 24 * 3600 * 1000;
const KEEP = new Set(["farms", "reports", "service-requests", "orders", "campaigns", "articles", "notifications", "groups", "spray-products", "products", "config", "site"]);

type Saved = { owner: number; at: number; build?: string; state: ReturnType<typeof dehydrate> };

let owner: number | null = null;
export const setCacheOwner = (id: number | null) => { owner = id; };
export const dropCache = () => { owner = null; try { localStorage.removeItem(KEY); } catch { /* storage may be off */ } };

const knownUser = (): number | null => {
  try { return (JSON.parse(localStorage.getItem(USER) ?? "null") as { id?: number } | null)?.id ?? null; } catch { return null; }
};

/** Call once, before the first page is drawn. */
export const startCache = (qc: QueryClient) => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    if (saved && saved.build === __APP_BUILD__ && saved.owner === knownUser() && Date.now() - saved.at < WEEK && localStorage.getItem("agrimika_tokens")) hydrate(qc, saved.state);
    else if (saved) localStorage.removeItem(KEY);
  } catch { localStorage.removeItem(KEY); }

  let timer: number | undefined;
  qc.getQueryCache().subscribe(() => {
    if (owner === null) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (owner === null) return;
      try {
        const state = dehydrate(qc, { shouldDehydrateQuery: (q) => q.state.status === "success" && KEEP.has(String(q.queryKey[0])) });
        localStorage.setItem(KEY, JSON.stringify({ owner, at: Date.now(), build: __APP_BUILD__, state } satisfies Saved));
      } catch { /* full or unavailable: the app works without it */ }
    }, 1000);
  });
};

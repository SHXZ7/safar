import { useEffect, useState } from 'react';
import { loadPlacePage, type PlacePage } from '@/utils/home-data';

// Pages already seen come back at once. The oldest are forgotten.
const cache = new Map<string, Promise<PlacePage>>();
const LIMIT = 40;

function cachedPage(url: string) {
  let request = cache.get(url);
  if (!request) {
    request = loadPlacePage(url);
    cache.set(url, request);
    // A failure is not remembered, so the next try asks again.
    request.catch(() => cache.delete(url));
    if (cache.size > LIMIT) cache.delete(cache.keys().next().value!);
  }
  return request;
}

type Loaded = { url: string; attempt: number; page?: PlacePage };

/** One page of places from the server. Pass null to wait. */
export function usePlacePage(url: string | null) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [last, setLast] = useState<PlacePage>();

  useEffect(() => {
    if (!url) return;
    let wanted = true;
    cachedPage(url).then(
      page => { if (wanted) { setLoaded({ url, attempt, page }); setLast(page); } },
      () => { if (wanted) setLoaded({ url, attempt }); },
    );
    return () => { wanted = false; };
  }, [url, attempt]);

  const current = loaded && loaded.url === url && loaded.attempt === attempt ? loaded : null;
  const status: 'loading' | 'ready' | 'error' = !current ? 'loading' : current.page ? 'ready' : 'error';
  return {
    status,
    page: current?.page,
    /** The most recent page, for details that stay true while the next one loads. */
    last,
    /** Asks the server again, forgetting what was cached. */
    reload: () => { cache.clear(); setAttempt(value => value + 1); },
  };
}

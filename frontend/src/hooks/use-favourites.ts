import { useCallback, useEffect, useState } from 'react';
import { favouritesStorage } from '@/services/favourites-storage';
import { parseFavourites, toggleFavourite } from '@/utils/favourites';

const NONE: string[] = [];

/**
 * Hearted places. An account's choices are saved on this device; with no `owner`, as in a demo,
 * they last only while the screen is open.
 */
export function useFavourites(owner: string | null) {
  const [saved, setSaved] = useState<{ owner: string | null; ids: string[] }>({ owner, ids: NONE });
  const ids = saved.owner === owner ? saved.ids : NONE;

  useEffect(() => {
    if (!owner) return;
    let cancelled = false;
    favouritesStorage.get(owner).then(stored => {
      if (!cancelled) setSaved({ owner, ids: parseFavourites(stored) });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [owner]);

  const toggle = useCallback((id: string) => {
    const next = toggleFavourite(ids, id);
    setSaved({ owner, ids: next });
    // The heart keeps its new state for this visit even if the device cannot store it.
    if (owner) favouritesStorage.set(owner, JSON.stringify(next)).catch(() => {});
  }, [ids, owner]);

  return { ids, toggle };
}

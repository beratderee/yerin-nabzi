import { useEffect, useMemo, useState } from 'react';
import { Quake } from 'yerin-nabzi-shared';
import { catalogKey, learnRhythm, mergeCatalog, Rhythm } from './rhythm';

interface Learned {
  key: string;
  rhythm?: Rhythm;
}

/** Learns in the browser after the page has painted, and again only when the catalogue changes. */
export function useRhythm(history: Quake[], current: Quake[], end: number): Learned | undefined {
  const [learned, setLearned] = useState<Learned>();
  const catalog = useMemo(() => mergeCatalog(history, current), [history, current]);
  const key = catalogKey(catalog);

  useEffect(() => {
    if (history.length === 0 || learned?.key === key) {
      return undefined;
    }
    const timer = setTimeout(() => setLearned({ key, rhythm: learnRhythm(catalog, end) }), 50);
    return () => clearTimeout(timer);
  }, [catalog, end, history.length, key, learned?.key]);

  return history.length > 0 ? learned : undefined;
}

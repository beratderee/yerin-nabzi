import { useCallback, useEffect, useState } from 'react';
import { usePluginUserStorage } from '@grafana/runtime';

const KEY = 'checklist';

function parse(saved: string | null): string[] {
  try {
    const value = JSON.parse(saved ?? '[]');
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** What the user has ticked. Grafana keeps it per user, or in this browser when nobody is signed in. */
export function useChecklist(): [ReadonlySet<string>, (id: string) => void] {
  const storage = usePluginUserStorage();
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let active = true;
    storage.getItem(KEY).then(
      (saved) => active && setDone(new Set(parse(saved))),
      () => undefined // Nothing readable was saved, so the list starts empty.
    );
    return () => {
      active = false;
    };
  }, [storage]);

  const toggle = useCallback(
    (id: string) => {
      const next = new Set(done);
      if (!next.delete(id)) {
        next.add(id);
      }
      setDone(next);
      storage.setItem(KEY, JSON.stringify([...next])).catch((error) => console.error('Liste kaydedilemedi', error));
    },
    [done, storage]
  );
  return [done, toggle];
}

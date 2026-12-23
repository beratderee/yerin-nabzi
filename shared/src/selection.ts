import { useCallback, useEffect, useRef, useState } from 'react';
import { BusEventBase, BusEventWithPayload } from '@grafana/data';
import { getAppEvents } from '@grafana/runtime';

/** Sent over Grafana's own event bus, so every Yerin Nabzı panel on the page follows the same earthquake. */
class QuakeSelected extends BusEventWithPayload<{ id?: string }> {
  static type = 'yerin-nabzi-quake-selected';
}

/** Grafana opens a panel only when it scrolls into view. By then the choice may have been made, so it asks. */
class SelectionAsked extends BusEventBase {
  static type = 'yerin-nabzi-selection-asked';
}

/**
 * The chosen earthquake and a toggle for it. Nothing chosen means "follow the newest one",
 * and choosing the same earthquake again goes back to that.
 */
export function useSelectedQuake(): [string | undefined, (id: string) => void] {
  const [selectedId, setSelectedId] = useState<string>();
  const latest = useRef<string | undefined>(undefined);

  useEffect(() => {
    const events = getAppEvents();
    const subscription = events.getStream(QuakeSelected).subscribe(({ payload }) => {
      latest.current = payload.id;
      setSelectedId(payload.id);
    });
    subscription.add(
      events.getStream(SelectionAsked).subscribe(() => {
        if (latest.current !== undefined) {
          events.publish(new QuakeSelected({ id: latest.current }));
        }
      })
    );
    events.publish(new SelectionAsked());
    return () => subscription.unsubscribe();
  }, []);

  const toggle = useCallback(
    (id: string) => getAppEvents().publish(new QuakeSelected({ id: id === selectedId ? undefined : id })),
    [selectedId]
  );
  return [selectedId, toggle];
}

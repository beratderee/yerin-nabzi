import { RefObject, useLayoutEffect, useRef, useState } from 'react';

/** Height that the rest of the layout leaves for an element, kept up to date when the text around it wraps. */
export function useFreeHeight(minimum: number): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(minimum);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    const observer = new ResizeObserver(([entry]) =>
      setHeight(Math.max(minimum, Math.floor(entry.contentRect.height)))
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [minimum]);

  return [ref, height];
}

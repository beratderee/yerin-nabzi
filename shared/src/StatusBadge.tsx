import React, { CSSProperties } from 'react';
import { css, keyframes } from '@emotion/css';

const pulse = keyframes({ '50%': { opacity: 0.25 } });
const root = css({ display: 'flex', alignItems: 'center', gap: '0.5em', fontWeight: 600, letterSpacing: 0 });
const dot = css({ width: '0.6em', height: '0.6em', borderRadius: '50%', border: '2px solid currentColor' });
const live = css({
  backgroundColor: 'currentColor',
  '@media (prefers-reduced-motion: no-preference)': { animation: `${pulse} 2s ease-in-out infinite` },
});

export function StatusBadge({ status, style }: { status: string; style?: CSSProperties }) {
  return (
    <span className={root} role="status" style={style}>
      <span className={status === 'Canlı' ? `${dot} ${live}` : dot} />
      {status}
    </span>
  );
}

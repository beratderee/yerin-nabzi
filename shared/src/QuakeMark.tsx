import React, { ReactNode } from 'react';
import { css } from '@emotion/css';
import { formatMagnitude } from './format';
import { formatMoment } from './quakes';
import { Quake } from './types';

const mark = css({
  cursor: 'pointer',
  outline: 'none',
  '&:focus-visible circle:last-of-type': { stroke: '#FFFFFF', strokeWidth: 3 },
});
const tooltip = css({
  position: 'absolute',
  transform: 'translate(-50%, -100%)',
  width: 'max-content',
  maxWidth: 220,
  padding: '6px 10px',
  borderRadius: 6,
  backgroundColor: '#FFF3D6',
  color: '#2A0F3A',
  fontSize: 13,
  lineHeight: 1.35,
  pointerEvents: 'none',
});

interface MarkProps {
  quake: Quake;
  timeZone: string;
  active: boolean;
  onSelect: (id: string) => void;
  onHover: (hovered: boolean) => void;
  children: ReactNode;
}

/** An earthquake inside an SVG that works with mouse, keyboard and screen readers. */
export function QuakeMark({ quake, timeZone, active, onSelect, onHover, children }: MarkProps) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${quake.region}, büyüklük ${formatMagnitude(quake.magnitude)}, ${formatMoment(quake.time, timeZone)}`}
      aria-pressed={active}
      className={mark}
      onClick={() => onSelect(quake.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(quake.id);
        }
      }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
    >
      {children}
    </g>
  );
}

interface TooltipProps {
  quake: Quake;
  timeZone: string;
  x: number;
  y: number;
  panelWidth: number;
  note?: string;
}

export function QuakeTooltip({ quake, timeZone, x, y, panelWidth, note }: TooltipProps) {
  const left = Math.min(Math.max(x, 110), Math.max(110, panelWidth - 110));
  return (
    <div className={tooltip} style={{ left, top: y - 14 }}>
      <strong>
        {formatMagnitude(quake.magnitude)} {quake.region}
      </strong>
      <div>{formatMoment(quake.time, timeZone)}</div>
      {note && <div>{note}</div>}
    </div>
  );
}

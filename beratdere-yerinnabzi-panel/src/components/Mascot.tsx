import React from 'react';
import { Cat } from 'yerin-nabzi-shared';
import { COLORS } from './colors';

interface MascotProps {
  /** Bottom right corner of the drawing. */
  right: number;
  bottom: number;
  scale: number;
  /** 0 = calm tea, 1 = the strongest ripple. */
  shake: number;
}

function teaSurface(shake: number): string {
  const points = Array.from({ length: 19 }, (_, i) => {
    const x = 12 + i * 2;
    return `L${x} ${(24 + shake * 7 * Math.sin(x / 3)).toFixed(1)}`;
  });
  return `M12 24${points.join('')}C44 34 40 38 40 48C41 60 49 66 49 76C48 90 43 96 38 96H22C17 96 12 90 11 76C11 66 19 60 20 48C20 38 16 34 12 24Z`;
}

/** The campus cat and its glass of tea, watching the water. */
export function Mascot({ right, bottom, scale, shake }: MascotProps) {
  return (
    <g transform={`translate(${right - 370 * scale} ${bottom - 200 * scale}) scale(${scale})`} data-testid="mascot">
      <Cat color={COLORS.shore} rim="#FF9D5C" transform="translate(100 0)" />
      <g transform="translate(10 98)">
        <path d={teaSurface(shake)} fill={COLORS.tea} />
        <path
          d="M8 4C9 28 19 36 18 48C17 62 8 66 9 78C10 92 16 98 22 98H38C44 98 50 92 51 78C52 66 43 62 42 48C41 36 51 28 52 4Z"
          fill="none"
          stroke={COLORS.sun}
          strokeWidth="2.5"
        />
        <path d="M-6 100H66" stroke={COLORS.sun} strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

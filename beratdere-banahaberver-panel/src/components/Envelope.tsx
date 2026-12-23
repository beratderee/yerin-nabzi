import React from 'react';
import { css } from '@emotion/css';
import { Cat, formatMagnitude } from 'yerin-nabzi-shared';
import { COLORS } from './colors';

const letter = css({
  '@media (prefers-reduced-motion: no-preference)': { transition: 'transform 600ms cubic-bezier(.2, 1.2, .4, 1)' },
});

/** The cat brings the mail. Once subscribed, the letter comes out and shows the chosen magnitude. */
export function Envelope({ open, magnitude, className }: { open: boolean; magnitude: number; className?: string }) {
  return (
    <svg viewBox="0 0 460 330" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden>
      <Cat color={COLORS.shore} rim={COLORS.sun} transform="translate(262 128)" />
      <path d="M20 170L150 74L280 170V330H20Z" fill={COLORS.fold} />
      <g className={letter} style={{ transform: `translateY(${open ? 0 : 172}px)` }}>
        <rect x="44" y="28" width="212" height="240" rx="6" fill="#FFFFFF" />
        <circle cx="150" cy="104" r="56" fill={COLORS.sun} />
        <text x="149" y="122" textAnchor="middle" fontSize="52" fontWeight="800" letterSpacing="-2" fill={COLORS.ink}>
          {formatMagnitude(magnitude)}
        </text>
      </g>
      <path d="M20 170L150 262L280 170V330H20Z" fill={COLORS.paper} />
      <path d="M20 330L124 243M280 330L176 243" stroke={COLORS.fold} strokeWidth="4" />
    </svg>
  );
}

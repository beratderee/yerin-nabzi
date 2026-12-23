import React, { useId } from 'react';
import { css } from '@emotion/css';
import { Cat } from 'yerin-nabzi-shared';
import { COLORS } from './colors';

const BAG = 'M20 112C20 62 56 38 110 38S200 62 200 112V220Q200 248 172 248H48Q20 248 20 220Z';
const BAG_TOP = 38;
const BAG_BOTTOM = 248;

const level = css({
  '@media (prefers-reduced-motion: no-preference)': { transition: 'transform 500ms cubic-bezier(.2, 1.3, .4, 1)' },
});

/** A backpack that fills up with every packed item, and the cat that guards it. */
export function Scene({ filled, showCat, className }: { filled: number; showCat: boolean; className?: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden>
      {showCat && (
        <g data-testid="cat">
          <Cat color={COLORS.shore} rim={COLORS.page} transform="translate(0 25) scale(1.12)" />
        </g>
      )}
      <g transform={showCat ? 'translate(190 0)' : 'translate(90 0)'}>
        <clipPath id={clip}>
          <path d={BAG} />
        </clipPath>
        <path d="M78 46C78 8 142 8 142 46" fill="none" stroke={COLORS.bagLine} strokeWidth="13" />
        <path d={BAG} fill={COLORS.bag} />
        <g clipPath={`url(#${clip})`}>
          <rect
            className={level}
            width="220"
            height={BAG_BOTTOM - BAG_TOP}
            y={BAG_BOTTOM}
            fill={COLORS.page}
            style={{ transform: `translateY(${-filled * (BAG_BOTTOM - BAG_TOP)}px)` }}
          />
        </g>
        <path d="M20 118Q110 150 200 118" fill="none" stroke={COLORS.bagLine} strokeWidth="6" />
        <rect x="50" y="162" width="120" height="64" rx="16" fill="none" stroke={COLORS.bagLine} strokeWidth="6" />
        <path d="M110 134V158M98 186H122" stroke={COLORS.bagLine} strokeWidth="9" strokeLinecap="round" />
        <path d={BAG} fill="none" stroke={COLORS.bagLine} strokeWidth="6" />
      </g>
    </svg>
  );
}

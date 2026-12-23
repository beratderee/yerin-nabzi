import React from 'react';

/** The campus cat. It sits in a box of 200 x 200 units. */
export function Cat({ color, rim, transform }: { color: string; rim: string; transform?: string }) {
  return (
    <g fill={color} transform={transform}>
      <path d="M122 186C172 196 190 160 170 134C160 120 146 132 156 144C164 158 146 170 122 164Z" />
      <path d="M80 62C124 74 136 138 130 201H30C24 138 36 74 80 62Z" />
      <path d="M46 58L44 10L68 28Q80 25 92 28L116 10L114 58Q110 84 80 84T46 58Z" />
      <path
        d="M47 12L68 28Q80 25 92 28L113 12L113 40M128 92Q136 142 132 192"
        fill="none"
        stroke={rim}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

import React from 'react';
import { COLORS } from './colors';

interface SceneryProps {
  width: number;
  horizon: number;
  scale: number;
  /** Text inside the sun. */
  sunText: string;
}

const HANGERS = Array.from({ length: 20 }, (_, i) => {
  const t = (i + 1) / 21;
  return `M${(430 + 420 * t).toFixed(1)} ${(262 + 2 * t * (1 - t) * 286).toFixed(1)}V426`;
}).join('');

/** Sky, hills, Rumeli Hisarı, the bridge and the sun. The scene is drawn for a 470 px high sky and scaled. */
export function Scenery({ width, horizon, scale, sunText }: SceneryProps) {
  const top = horizon - 470 * scale;
  return (
    <>
      <svg width={width} height={horizon} viewBox="0 0 1280 470" preserveAspectRatio="none">
        <rect width="1280" height="470" fill={COLORS.sky} />
        <path d="M0 190Q320 150 640 186T1280 176V470H0Z" fill={COLORS.skyMiddle} />
        <path d="M0 300Q300 262 660 300T1280 284V470H0Z" fill={COLORS.skyLow} />
      </svg>
      <g transform={`translate(${width / 2 - 640 * scale} ${top}) scale(${scale})`}>
        <circle cx="640" cy="216" r="150" fill={COLORS.sun} />
        <text x="638" y="264" textAnchor="middle" fontWeight="800" fontSize="138" letterSpacing="-2" fill={COLORS.ink}>
          {sunText}
        </text>
      </g>
      <svg y={top} width={width} height={470 * scale} viewBox="0 0 1280 470" preserveAspectRatio="none">
        <path
          d="M0 392Q120 352 250 384T520 420Q700 398 860 404T1090 366Q1190 346 1280 372V470H0Z"
          fill={COLORS.farHill}
        />
        <path d="M1280 330Q1150 330 1070 392T920 470H1280Z" fill={COLORS.nearHill} />
      </svg>
      <g transform={`translate(0 ${top}) scale(${scale})`} fill={COLORS.nearHill}>
        <path d="M0 372Q90 330 190 372T380 470H0Z" />
        <path d="M36 372V292h6v-9h9v9h8v-9h9v9h8v-9h9v9h6V372ZM166 392V330h5v-8h8v8h7v-8h8v8h7v-8h8v8h5V400ZM90 350h80v40H90Z" />
      </g>
      <g transform={`translate(${width / 2 - 640 * scale} ${top}) scale(${scale})`}>
        <path d={HANGERS} stroke={COLORS.bridge} strokeWidth="1.6" />
        <path
          d="M150 424Q330 400 430 262Q640 548 850 262Q950 400 1130 424"
          fill="none"
          stroke={COLORS.bridge}
          strokeWidth="5"
        />
        <path d="M420 252h20v230h-20zM840 252h20v230h-20z" fill={COLORS.bridge} />
      </g>
      <rect y={top + 424 * scale} width={width} height={11 * scale} fill={COLORS.bridge} />
    </>
  );
}

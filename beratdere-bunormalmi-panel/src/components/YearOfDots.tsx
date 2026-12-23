import React, { useState } from 'react';
import { css } from '@emotion/css';
import { dateTimeFormat } from '@grafana/data';
import { Cat, Quake, QuakeTooltip } from 'yerin-nabzi-shared';
import { Judged, WEEK_MS } from '../lib/rhythm';
import { useFreeHeight } from '../lib/useFreeHeight';
import { percent } from '../lib/verdict';
import { COLORS } from './colors';

interface Props {
  /** Earthquakes near the active one, oldest first. */
  near: Judged[];
  active: Judged;
  width: number;
  timeZone: string;
  showCat: boolean;
  /** Earthquakes the other panels know too, so they can follow a click. */
  selectable: Set<string>;
  onSelect: (id: string) => void;
}

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AXIS_HEIGHT = 30;
const TOP = 26;
const MAX_SLOT = 24;
const MIN_COLUMN = 15;

const MIN_HEIGHT = 200;
const LABEL_WIDTH = 110;

const root = css({ position: 'relative', flex: `1 0 ${MIN_HEIGHT}px`, '& > svg': { position: 'absolute', inset: 0 } });
const dot = css({ '@media (prefers-reduced-motion: no-preference)': { transition: 'opacity 250ms' } });

function dotRadius(magnitude: number, slot: number): number {
  return (slot / 2) * Math.min(1, 0.48 + (magnitude - 3) * 0.19);
}

function noteFor({ own, root: start, quake }: Judged): string {
  return start.id === quake.id
    ? `Bağımsız olma olasılığı ${percent(own)}`
    : `Tetiklenmiş olma olasılığı ${percent(1 - own)}`;
}

/** One dot for each earthquake, one column for each week. The last column ends at the active earthquake. */
export function YearOfDots({ near, active, width, timeZone, showCat, selectable, onSelect }: Props) {
  const [ref, height] = useFreeHeight(MIN_HEIGHT);
  const [hovered, setHovered] = useState<{ quake: Quake; note: string; x: number; y: number }>();

  const catWidth = showCat && width >= 900 ? 120 : 0;
  const plotWidth = width - catWidth;
  const weeks = Math.min(52, Math.max(8, Math.floor(plotWidth / MIN_COLUMN)));
  const column = plotWidth / weeks;
  const base = height - AXIS_HEIGHT;
  const end = active.quake.time;

  const columns = Array.from({ length: weeks }, (): Judged[] => []);
  near.forEach((item) => {
    const index = weeks - 1 - Math.floor((end - item.quake.time) / WEEK_MS);
    columns[index]?.push(item);
  });
  const tallest = Math.max(1, ...columns.map((items) => items.length));
  const slot = Math.min(MAX_SLOT, column, (base - TOP) / tallest);
  const xOf = (index: number) => catWidth + (index + 0.5) * column;

  const monthOf = (index: number) =>
    Number(dateTimeFormat(end - (weeks - 1 - index) * WEEK_MS, { timeZone, format: 'M' }));
  const last = columns[weeks - 1];
  const underLabel = Math.max(...columns.slice(-Math.ceil(LABEL_WIDTH / column)).map((items) => items.length));
  const inSequence = near.filter((item) => item.root.id === active.root.id).length;

  return (
    <div ref={ref} className={root}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Son ${weeks} haftada yakında ${columns.flat().length} deprem, son 7 günde ${last.length}. Aynı dizide ${inSequence} deprem.`}
      >
        {catWidth > 0 && (
          <g data-testid="cat">
            <Cat color={COLORS.shore} rim={COLORS.own} transform={`translate(-8 ${base - 100}) scale(0.5)`} />
          </g>
        )}
        <path d={`M0 ${base}H${width}`} stroke={COLORS.line} />

        {columns.map((_, index) => {
          const starts = index > 0 && monthOf(index) !== monthOf(index - 1);
          return (
            starts &&
            index < weeks - 2 && (
              <text key={index} x={xOf(index)} y={base + 21} textAnchor="middle" fill={COLORS.soft} fontSize={13}>
                {MONTHS[monthOf(index) - 1]}
              </text>
            )
          );
        })}
        <text
          x={xOf(weeks - 1) + slot / 2}
          y={base - underLabel * slot - 9}
          textAnchor="end"
          fill={COLORS.paper}
          fontSize={14}
          fontWeight={600}
        >
          Son 7 gün: {last.length}
        </text>

        {columns.map((items, index) =>
          items.map((item, i) => {
            const { quake } = item;
            const x = xOf(index);
            const y = base - (i + 0.5) * slot - 1;
            const isActive = quake.id === active.quake.id;
            const canSelect = selectable.has(quake.id);
            const radius = dotRadius(quake.magnitude, slot);
            return (
              <g
                key={quake.id}
                className={dot}
                opacity={item.root.id === active.root.id ? 1 : 0.45}
                style={{ cursor: canSelect ? 'pointer' : 'default' }}
                onClick={canSelect ? () => onSelect(quake.id) : undefined}
                onMouseEnter={() => setHovered({ quake, note: noteFor(item), x, y })}
                onMouseLeave={() => setHovered(undefined)}
              >
                <rect x={x - column / 2} y={y - slot / 2} width={column} height={slot} fill="transparent" />
                <circle
                  data-testid={isActive ? 'active-dot' : undefined}
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={item.root.id === quake.id ? COLORS.own : COLORS.triggered}
                  stroke={isActive ? '#FFFFFF' : COLORS.night}
                  strokeWidth={isActive ? 2.5 : 1}
                />
              </g>
            );
          })
        )}
      </svg>
      {hovered && <QuakeTooltip {...hovered} timeZone={timeZone} panelWidth={width} />}
    </div>
  );
}

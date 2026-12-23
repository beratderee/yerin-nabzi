import React, { useMemo, useState } from 'react';
import { dateTimeFormat, PanelProps } from '@grafana/data';
import {
  emptyMessage,
  formatMagnitude,
  formatMoment,
  PLACES,
  QuakeMark,
  QuakeTooltip,
  readQuakes,
  SERIOUS_MESSAGE,
  StatusBadge,
  useSelectedQuake,
  waveSeconds,
} from 'yerin-nabzi-shared';
import { css, keyframes } from '@emotion/css';
import { useStyles2 } from '@grafana/ui';
import '@fontsource/sora/400.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/800.css';
import { buildDayLines, Peak } from '../lib/waves';
import { PanelOptions } from '../types';
import { COLORS } from './colors';
import { Mascot } from './Mascot';
import { Scenery } from './Scenery';

type Props = PanelProps<PanelOptions>;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function BosphorusPanel({ options, data, width, height, timeRange, timeZone }: Props) {
  const styles = useStyles2(getStyles);
  const [selectedId, toggle] = useSelectedQuake();
  const [hovered, setHovered] = useState<Peak>();
  const [openedAt] = useState(() => Date.now());

  const scale = clamp(Math.min(width / 1280, height / 800), 0.36, 1.6);
  const horizon = height * 0.5875;
  // On a phone the footer text wraps to four short lines.
  const shoreTop = height - Math.max(94 * scale, width < 480 ? 92 : 62);
  const rangeEnd = timeRange.to.valueOf();
  const { quakes, source, status, end } = useMemo(
    () => readQuakes(data.series, data.state, rangeEnd),
    [data.series, data.state, rangeEnd]
  );
  const lines = useMemo(
    () =>
      buildDayLines(quakes, end, options.days, timeZone, {
        width,
        top: horizon + 30 * scale,
        bottom: shoreTop - 16 * scale,
        scale,
      }),
    [quakes, end, options.days, timeZone, width, horizon, shoreTop, scale]
  );

  const visible = lines.flatMap((line) => line.peaks.map((peak) => peak.quake)).sort((a, b) => b.time - a.time);
  const selected = visible.find((quake) => quake.id === selectedId) ?? visible[0];
  const strongest = visible.reduce((max, quake) => Math.max(max, quake.magnitude), 0);
  const serious = selected !== undefined && selected.magnitude >= options.seriousFrom;

  const formatDay = (time: number) => dateTimeFormat(time, { timeZone, format: 'DD.MM' });
  const formatDate = (time: number) => dateTimeFormat(time, { timeZone, format: 'YYYY-MM-DD' });
  const isToday = formatDate(end) === formatDate(openedAt);

  const threshold = source.minMagnitude ? `${formatMagnitude(source.minMagnitude)} ve üzeri ` : '';
  let message = `Son ${options.days} günde ${threshold}${visible.length} deprem, en büyüğü ${formatMagnitude(strongest)}.`;
  if (!selected) {
    message = emptyMessage(data.state);
  } else if (serious) {
    message = SERIOUS_MESSAGE;
  }

  const text = (size: number, min = 11) => ({ fontSize: Math.max(min, size * scale) });
  const edge = Math.max(12, 40 * scale);

  return (
    <div className={styles.root} style={{ width, height }}>
      <svg width={width} height={height} className={styles.scene}>
        <Scenery
          width={width}
          horizon={horizon}
          scale={scale}
          sunText={selected ? formatMagnitude(selected.magnitude) : '–'}
        />
        <rect y={horizon} width={width} height={height - horizon} fill={COLORS.water} />
        {[6, 12, 18].map((hour) => (
          <text
            key={hour}
            x={(hour / 24) * width}
            y={horizon + 16 * scale}
            textAnchor="middle"
            fill="#CDB4DE"
            fontWeight="600"
            style={text(12, 10)}
          >
            {String(hour).padStart(2, '0')}.00
          </text>
        ))}
        {lines.map((line, index) => {
          const isLast = index === lines.length - 1;
          const color = COLORS.waves[Math.floor((index / lines.length) * COLORS.waves.length)];
          return (
            <g
              key={line.day}
              className={isLast ? styles.swell : undefined}
              style={{ transformOrigin: `0 ${line.baseY}px` }}
            >
              <path d={`${line.path}V${height}H0Z`} fill={COLORS.water} />
              <path
                d={line.path}
                fill="none"
                stroke={isLast ? COLORS.today : color}
                strokeWidth={(isLast ? 3.2 : 1.6) * Math.max(scale, 0.6)}
                strokeLinejoin="round"
              />
            </g>
          );
        })}
        <rect y={shoreTop} width={width} height={height - shoreTop} fill={COLORS.shore} />
        {options.showMascot && !serious && (
          <Mascot
            right={width}
            bottom={shoreTop}
            scale={scale}
            shake={selected ? clamp((selected.magnitude - 2.5) / 2.5, 0, 1) : 0}
          />
        )}
        {lines.flatMap((line) =>
          line.peaks.map((peak) => {
            const active = peak.quake.id === selected?.id;
            return (
              <QuakeMark
                key={peak.quake.id}
                quake={peak.quake}
                timeZone={timeZone}
                active={active}
                onSelect={toggle}
                onHover={(on) => setHovered(on ? peak : undefined)}
              >
                <circle cx={peak.x} cy={peak.y} r={Math.max(12, 16 * scale)} fill="transparent" />
                <circle
                  cx={peak.x}
                  cy={peak.y}
                  r={(active ? 7 : 3.5) * Math.max(scale, 0.7)}
                  fill={active ? COLORS.sun : COLORS.today}
                />
              </QuakeMark>
            );
          })
        )}
      </svg>

      <div className={styles.heading} style={{ left: edge, top: 30 * scale }}>
        <div className={styles.title} style={text(44, 18)}>
          Yerin Nabzı
          {status && <StatusBadge status={status} style={text(18, 12)} />}
        </div>
        {selected && (
          <div style={{ ...text(18), marginTop: 12 * scale }}>
            <div>
              {selected.region}, {formatMoment(selected.time, timeZone)}
            </div>
            <div>
              Dalga {PLACES[options.place].toward} yaklaşık {waveSeconds(selected, options.place)} saniyede ulaştı
            </div>
          </div>
        )}
      </div>

      {lines.length > 1 && (
        <>
          <span className={styles.dayLabel} style={{ ...text(13), left: edge - 8, top: lines[0].baseY }}>
            {lines.length - 1} gün önce
          </span>
          <span
            className={styles.dayLabel}
            style={{ ...text(14), left: edge - 8, top: lines[lines.length - 1].baseY, color: COLORS.today }}
          >
            {isToday ? 'Bugün' : formatDay(end)}
          </span>
        </>
      )}

      <div className={styles.footer} style={{ height: height - shoreTop, padding: `0 ${edge}px` }}>
        <div className={styles.message} style={text(20, 13)}>
          {message}
        </div>
        <div className={styles.credits} style={text(14)}>
          <strong>
            Geliştiren: {options.developer}, {options.term}
          </strong>
          <span>{options.note}</span>
        </div>
      </div>

      {hovered && (
        <QuakeTooltip quake={hovered.quake} timeZone={timeZone} x={hovered.x} y={hovered.y} panelWidth={width} />
      )}
    </div>
  );
}

const swell = keyframes({ from: { transform: 'scaleY(0)' }, to: { transform: 'scaleY(1)' } });

const getStyles = () => ({
  root: css({
    position: 'relative',
    overflow: 'hidden',
    fontFamily: 'Sora, sans-serif',
    color: COLORS.ink,
    lineHeight: 1.45,
  }),
  scene: css({ position: 'absolute', inset: 0, display: 'block' }),
  swell: css({
    '@media (prefers-reduced-motion: no-preference)': { animation: `${swell} 900ms cubic-bezier(.2,1.4,.4,1)` },
  }),
  heading: css({ position: 'absolute', fontWeight: 600, pointerEvents: 'none' }),
  title: css({
    display: 'flex',
    alignItems: 'center',
    gap: '0.45em',
    fontWeight: 800,
    lineHeight: 1,
    letterSpacing: '-0.03em',
  }),
  dayLabel: css({
    position: 'absolute',
    transform: 'translateY(-50%)',
    padding: '0 8px',
    // An outline instead of a box, so peaks just after midnight stay visible behind the label.
    WebkitTextStroke: `5px ${COLORS.water}`,
    paintOrder: 'stroke fill',
    color: '#E9C9F0',
    fontWeight: 600,
    lineHeight: 1.3,
    pointerEvents: 'none',
  }),
  footer: css({
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 4,
    color: COLORS.paper,
  }),
  message: css({ fontWeight: 600, lineHeight: 1.3 }),
  credits: css({
    '& strong': { fontWeight: 600 },
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 16,
  }),
});

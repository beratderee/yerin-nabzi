import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanelProps } from '@grafana/data';
import { css } from '@emotion/css';
import { useStyles2 } from '@grafana/ui';
import {
  emptyMessage,
  formatMagnitude,
  formatMoment,
  PLACES,
  Quake,
  QuakeMark,
  QuakeTooltip,
  readQuakes,
  SERIOUS_MESSAGE,
  StatusBadge,
  useSelectedQuake,
  waveSeconds,
} from 'yerin-nabzi-shared';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '@fontsource/jost/600.css';
import { emberLight, LIGHT_STEPS, WAVE_SPEED_UP } from '../lib/light';
import { DOTS, isOnMap, MAP_ASPECT, project } from '../lib/map';
import { PanelOptions } from '../types';
import { LightCanvas, WaveRequest } from './LightCanvas';

type Props = PanelProps<PanelOptions>;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Starts a wave for the shown earthquake, and again each time it changes or the button is pressed. */
function useWave(quake: Quake | undefined): [WaveRequest | undefined, () => void] {
  const [wave, setWave] = useState<WaveRequest>();
  const quakeRef = useRef(quake);
  useEffect(() => {
    quakeRef.current = quake;
  });
  const play = useCallback(() => setWave(quakeRef.current && { quake: quakeRef.current }), []);
  const id = quake?.id;
  useEffect(() => {
    play();
  }, [id, play]);
  return [wave, play];
}

export function LightMapPanel({ options, data, width, height, timeRange, timeZone }: Props) {
  const styles = useStyles2(getStyles);
  const [selectedId, toggle] = useSelectedQuake();
  const [hovered, setHovered] = useState<Quake>();
  const [seconds, setSeconds] = useState<number>();

  const rangeEnd = timeRange.to.valueOf();
  const { quakes, status } = useMemo(
    () => readQuakes(data.series, data.state, rangeEnd),
    [data.series, data.state, rangeEnd]
  );
  const embers = useMemo(() => emberLight(DOTS, quakes), [quakes]);
  // Small ones last, so a big neighbour does not cover them.
  const marks = useMemo(
    () => quakes.filter((quake) => isOnMap(quake.lat, quake.lon)).sort((a, b) => b.magnitude - a.magnitude),
    [quakes]
  );

  const selected = quakes.find((quake) => quake.id === selectedId) ?? quakes[0];
  const [wave, play] = useWave(selected);
  const place = PLACES[options.place];
  const arrival = selected ? waveSeconds(selected, options.place) : 0;
  const arrived = seconds === undefined || seconds >= arrival;
  const onSeconds = useCallback(
    (value?: number) => setSeconds(value === undefined ? undefined : Math.floor(value)),
    []
  );

  const narrow = width < 560;
  const scale = clamp(Math.min(width / 1280, height / 760), 0.5, 1.4);
  const edge = Math.max(12, 44 * scale);
  const headerHeight = 64 * scale + 8;
  const footerHeight = narrow ? 196 : 160 * scale + 20;
  const map = useMemo(() => {
    // The lower rows are Syria and the open sea, so the text may cover a little of them.
    const room = height - headerHeight - footerHeight * 0.75;
    const mapWidth = Math.max(80, Math.min(width, room / MAP_ASPECT));
    return {
      width: mapWidth,
      left: (width - mapWidth) / 2,
      top: headerHeight + Math.max(0, (room - mapWidth * MAP_ASPECT) / 2),
    };
  }, [width, height, headerHeight, footerHeight]);

  const toScreen = (lat: number, lon: number) => {
    const point = project(lat, lon);
    return { x: map.left + point.x * map.width, y: map.top + point.y * map.width };
  };
  const pin = toScreen(place.lat, place.lon);
  const pinTop = pin.y - 46 * scale;
  const text = (size: number, min: number) => ({ fontSize: Math.max(min, size * scale) });
  const spot = hovered && toScreen(hovered.lat, hovered.lon);

  return (
    <div className={styles.root} style={{ width, height }}>
      <LightCanvas
        width={width}
        height={height}
        map={map}
        embers={embers}
        wave={wave}
        onSeconds={onSeconds}
        minSeconds={arrival}
      />
      <svg width={width} height={height} className={styles.overlay}>
        <g className={styles.halo}>
          <path d={`M${pin.x} ${pin.y - 5}V${pinTop}h${10 * scale}`} fill="none" stroke="#FFFFFF" strokeWidth={1.5} />
          <circle cx={pin.x} cy={pin.y} r={4} fill="#FFFFFF" />
          <text x={pin.x + 14 * scale} y={pinTop} dominantBaseline="middle" fill="#FFFFFF" style={text(19, 12)}>
            {place.label}
          </text>
        </g>
        {marks.map((quake) => {
          const { x, y } = toScreen(quake.lat, quake.lon);
          const active = quake.id === selected?.id;
          return (
            <QuakeMark
              key={quake.id}
              quake={quake}
              timeZone={timeZone}
              active={active}
              onSelect={toggle}
              onHover={(on) => setHovered(on ? quake : undefined)}
            >
              <circle
                cx={x}
                cy={y}
                r={Math.max(9, 13 * scale)}
                fill="transparent"
                stroke={active ? '#FFFFFF' : 'none'}
                strokeWidth={2.5}
              />
            </QuakeMark>
          );
        })}
      </svg>

      <div className={styles.title} style={{ ...text(28, 18), left: edge, top: 26 * scale }}>
        Işık Haritası
        {status && <StatusBadge status={status} style={text(18, 12)} />}
      </div>

      <div className={styles.footer} style={{ left: edge, right: edge, bottom: 18 * scale, gap: 26 * scale }}>
        {selected ? (
          <div className={styles.facts} style={{ ...text(20, 13), columnGap: 30 * scale }}>
            <div className={styles.magnitude} style={text(108, 54)}>
              {formatMagnitude(selected.magnitude)}
            </div>
            <div>
              <strong>{selected.region}</strong>
              <br />
              {formatMoment(selected.time, timeZone)}
            </div>
            <div>
              <strong className={styles.number}>{arrived ? arrival : seconds} saniye</strong>
              <br />
              {arrived ? `${place.toward} yaklaşık varış` : `dalga ${place.toward} gidiyor`}
            </div>
            {selected.magnitude >= options.seriousFrom && <div className={styles.serious}>{SERIOUS_MESSAGE}</div>}
            <button type="button" className={styles.button} style={text(17, 13)} onClick={play}>
              Dalgayı oynat
            </button>
          </div>
        ) : (
          <div style={{ ...text(24, 15), fontWeight: 500 }}>{emptyMessage(data.state)}</div>
        )}
        <div className={styles.credits} style={text(15, 11)}>
          <strong>
            Geliştiren: {options.developer}, {options.term}
          </strong>
          <span className={styles.legend}>
            Büyüklük
            {LIGHT_STEPS.map((step) => (
              <span key={step.label} className={styles.legendItem}>
                <span className={styles.legendDot} style={{ backgroundColor: step.color }} />
                {step.label}
              </span>
            ))}
          </span>
          <span>
            {options.note} Dalga {WAVE_SPEED_UP} kat hızlı.
          </span>
        </div>
      </div>

      {hovered && spot && <QuakeTooltip quake={hovered} timeZone={timeZone} x={spot.x} y={spot.y} panelWidth={width} />}
    </div>
  );
}

const BACKGROUND = '#06070D';

const getStyles = () => ({
  root: css({
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: BACKGROUND,
    color: '#FFFFFF',
    fontFamily: 'Jost, sans-serif',
    lineHeight: 1.35,
    '& strong': { fontWeight: 600 },
  }),
  overlay: css({ position: 'absolute', inset: 0, display: 'block' }),
  halo: css({
    pointerEvents: 'none',
    '& text': { fontWeight: 500, stroke: BACKGROUND, strokeWidth: 5, paintOrder: 'stroke fill' },
  }),
  title: css({
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    gap: '0.6em',
    fontWeight: 600,
    lineHeight: 1,
    pointerEvents: 'none',
  }),
  footer: css({ position: 'absolute', display: 'flex', flexDirection: 'column', pointerEvents: 'none' }),
  facts: css({ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', rowGap: 8 }),
  magnitude: css({ color: '#FFE9A0', fontWeight: 500, lineHeight: 0.8, letterSpacing: '-0.04em' }),
  serious: css({ maxWidth: '16em', fontWeight: 500 }),
  number: css({ fontVariantNumeric: 'tabular-nums' }),
  button: css({
    marginLeft: 'auto',
    padding: '0.55em 1.2em',
    border: '1.5px solid #8A93B2',
    borderRadius: 999,
    backgroundColor: BACKGROUND,
    color: '#FFFFFF',
    fontWeight: 500,
    lineHeight: 1.3,
    cursor: 'pointer',
    pointerEvents: 'auto',
    '&:hover': { borderColor: '#FFFFFF' },
    '&:focus-visible': { outline: '3px solid #FFFFFF', outlineOffset: 3 },
  }),
  credits: css({
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 20,
    color: '#C3C9DD',
    '& strong': { color: '#FFFFFF' },
  }),
  legend: css({ display: 'flex', alignItems: 'center', gap: '0.8em' }),
  legendItem: css({ display: 'flex', alignItems: 'center', gap: '0.35em' }),
  legendDot: css({ width: '0.7em', height: '0.7em', borderRadius: '50%' }),
});

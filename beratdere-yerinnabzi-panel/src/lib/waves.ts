import { dateTimeFormat } from '@grafana/data';
import { TimeZone } from '@grafana/schema';
import { Quake } from 'yerin-nabzi-shared';

const DAY_MS = 24 * 60 * 60 * 1000;
const STEP_PX = 5;

export interface Peak {
  quake: Quake;
  x: number;
  y: number;
}

export interface DayLine {
  day: string;
  baseY: number;
  path: string;
  peaks: Peak[];
}

interface Layout {
  width: number;
  top: number;
  bottom: number;
  scale: number;
}

/** Small repeatable noise, so the water does not flicker when Grafana re-renders the panel. */
function noise(seed: number): number {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

export function peakHeight(magnitude: number, scale: number): number {
  return Math.max(5, (magnitude / 5) ** 2 * 112) * scale;
}

/** Position within the day, 0 = midnight, 1 = next midnight. */
export function dayFraction(time: number, timeZone: TimeZone): number {
  const [hours, minutes] = dateTimeFormat(time, { timeZone, format: 'HH:mm' }).split(':').map(Number);
  return (hours * 60 + minutes) / (24 * 60);
}

/**
 * One line of water per day, oldest first. An earthquake is a peak:
 * its place on the line is the hour, its height is the magnitude.
 */
export function buildDayLines(
  quakes: Quake[],
  end: number,
  days: number,
  timeZone: TimeZone,
  layout: Layout
): DayLine[] {
  const dayOf = (time: number) => dateTimeFormat(time, { timeZone, format: 'YYYY-MM-DD' });
  const { width, top, bottom, scale } = layout;

  return Array.from({ length: days }, (_, index) => {
    const day = dayOf(end - (days - 1 - index) * DAY_MS);
    const baseY = days === 1 ? bottom : top + ((bottom - top) * index) / (days - 1);
    const today = quakes.filter((quake) => dayOf(quake.time) === day);
    const peaks = today.map((quake) => ({
      quake,
      x: dayFraction(quake.time, timeZone) * width,
      y: baseY - peakHeight(quake.magnitude, scale),
    }));

    const points: string[] = [];
    for (let x = 0; x <= width + STEP_PX; x += STEP_PX) {
      const seed = index * 1000 + x;
      let rise = 0;
      for (const peak of peaks) {
        const spread = (9 + peak.quake.magnitude * 5) * scale;
        const distance = (x - peak.x) / spread;
        const shape = Math.exp(-distance * distance) * (0.72 + 0.28 * noise(seed + 0.5));
        // The tallest one wins. Adding them up would make close small earthquakes look like one big one.
        rise = Math.max(rise, (baseY - peak.y) * shape);
      }
      points.push(`${x} ${(baseY - rise - noise(seed) * 2.2 * scale).toFixed(1)}`);
    }
    return { day, baseY, path: `M${points.join('L')}`, peaks };
  });
}

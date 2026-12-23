import { FieldType, toDataFrame } from '@grafana/data';
import { distanceKm, formatMagnitude, parseQuakes, waveSeconds } from 'yerin-nabzi-shared';
import { buildDayLines, dayFraction, peakHeight } from './waves';

const noon = Date.UTC(2026, 11, 23, 12, 0);
const DAY = 24 * 60 * 60 * 1000;

const frame = toDataFrame({
  fields: [
    { name: 'time', type: FieldType.time, values: [noon - DAY, noon, noon] },
    { name: 'mag', type: FieldType.number, values: [2.8, 4.3, null] },
    { name: 'region', type: FieldType.string, values: ['Marmara', 'Ege Denizi', 'Eksik'] },
    { name: 'lat', type: FieldType.number, values: [40.75, 38.95, 38] },
    { name: 'lon', type: FieldType.number, values: [28.15, 26.2, 27] },
  ],
});

describe('parseQuakes', () => {
  it('returns the newest first and skips rows without a magnitude', () => {
    expect(parseQuakes([frame]).map((quake) => quake.region)).toEqual(['Ege Denizi', 'Marmara']);
  });

  it('ignores frames that are not about earthquakes', () => {
    const cpu = toDataFrame({ fields: [{ name: 'cpu', type: FieldType.number, values: [1] }] });
    expect(parseQuakes([cpu])).toEqual([]);
  });
});

describe('geo', () => {
  it('measures İstanbul to Ankara as roughly 350 km', () => {
    expect(distanceKm(41.01, 28.98, 39.93, 32.86)).toBeGreaterThan(340);
    expect(distanceKm(41.01, 28.98, 39.93, 32.86)).toBeLessThan(360);
  });

  it('estimates the arrival at the campus from the distance', () => {
    expect(waveSeconds(parseQuakes([frame])[0], 'campus')).toBe(97);
  });
});

describe('buildDayLines', () => {
  const layout = { width: 1000, top: 100, bottom: 300, scale: 1 };

  it('puts each earthquake on its own day, at its own hour', () => {
    const lines = buildDayLines(parseQuakes([frame]), noon, 3, 'utc', layout);
    expect(lines.map((line) => line.peaks.length)).toEqual([0, 1, 1]);
    expect(lines[2].peaks[0].x).toBe(500);
  });

  it('draws bigger earthquakes higher', () => {
    expect(peakHeight(4.3, 1)).toBeGreaterThan(peakHeight(2.8, 1));
  });

  it('does not add close earthquakes up into a bigger one', () => {
    const quakes = [0, 1, 2, 3].map((minute) => ({
      id: String(minute),
      time: noon + minute * 60_000,
      magnitude: 3,
      region: '',
      lat: 39,
      lon: 27,
    }));
    const [line] = buildDayLines(quakes, noon, 1, 'utc', layout);
    const top = Math.min(...[...line.path.matchAll(/ ([\d.]+)/g)].map((match) => Number(match[1])));
    expect(line.baseY - top).toBeLessThan(peakHeight(3, 1) + 3);
  });

  it('uses the dashboard time zone', () => {
    expect(dayFraction(noon, 'Europe/Istanbul')).toBeCloseTo(15 / 24);
  });
});

it('writes magnitudes the Turkish way', () => {
  expect(formatMagnitude(4.3)).toBe('4,3');
});

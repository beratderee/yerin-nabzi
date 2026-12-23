import { DEFAULT_QUERY, QuakeQuery } from '../types';
import { buildHistoryUrl, EmscFeature, matchesQuery, toQuake } from './emsc';

const query: QuakeQuery = { ...DEFAULT_QUERY, refId: 'A' };
// A real answer from the service, shortened.
const feature: EmscFeature = {
  id: '20261223_0000277',
  properties: {
    unid: '20261223_0000277',
    time: '2026-12-23T17:22:13.3Z',
    flynn_region: 'WESTERN TURKEY',
    lat: 39.1757,
    lon: 28.1452,
    depth: 4.5,
    auth: 'KOERI',
    lastupdate: '2026-12-23T17:27:48Z',
    mag: 2.7,
  },
};

describe('buildHistoryUrl', () => {
  const from = Date.UTC(2026, 11, 13);
  const to = Date.UTC(2026, 11, 23);

  it('sends the range in UTC, the magnitude and the area box', () => {
    const params = new URL(buildHistoryUrl('https://example.test/query', query, from, to)).searchParams;
    expect(params.get('start')).toBe('2026-12-13T00:00:00');
    expect(params.get('end')).toBe('2026-12-23T00:00:00');
    expect(params.get('minmag')).toBe('3');
    expect(params.get('minlat')).toBe('35.5');
    expect(params.get('maxlon')).toBe('45');
  });

  it('sends no box for the whole world', () => {
    const url = buildHistoryUrl('https://example.test/query', { ...query, area: 'world' }, from, to);
    expect(new URL(url).searchParams.has('minlat')).toBe(false);
  });
});

describe('toQuake', () => {
  it('reads a feature and names the nearest city', () => {
    expect(toQuake(feature)).toEqual({
      id: '20261223_0000277',
      time: Date.UTC(2026, 11, 23, 17, 22, 13, 300),
      magnitude: 2.7,
      region: 'Balıkesir yakınları',
      lat: 39.1757,
      lon: 28.1452,
      depth: 4.5,
      agency: 'KOERI',
      updated: Date.UTC(2026, 11, 23, 17, 27, 48),
    });
  });

  it.each([
    ['nothing', undefined],
    ['no magnitude', { ...feature, properties: { ...feature.properties, mag: undefined } }],
    ['a broken time', { ...feature, properties: { ...feature.properties, time: 'soon' } }],
  ])('skips a feature with %s', (_, broken) => {
    expect(toQuake(broken)).toBeUndefined();
  });

  it('translates a known sea and tidies an unknown region', () => {
    const at = (flynn_region: string) => toQuake({ ...feature, properties: { ...feature.properties, flynn_region } });
    expect(at('AEGEAN SEA')?.region).toBe('Ege Denizi');
    expect(at('SOUTHERN PERU')?.region).toBe('Southern Peru');
  });
});

describe('matchesQuery', () => {
  const quake = toQuake(feature)!;

  it('applies the magnitude and the area', () => {
    expect(matchesQuery(quake, { ...query, minMagnitude: 2.7 })).toBe(true);
    expect(matchesQuery(quake, { ...query, minMagnitude: 2.8 })).toBe(false);
    expect(matchesQuery({ ...quake, lat: -12 }, { ...query, minMagnitude: 0 })).toBe(false);
    expect(matchesQuery({ ...quake, lat: -12 }, { ...query, minMagnitude: 0, area: 'world' })).toBe(true);
  });
});

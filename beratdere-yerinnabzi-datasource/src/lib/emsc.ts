import { AreaKey, Quake, QuakeQuery } from '../types';
import { describePlace } from './places';

/** More rows than this are not asked for, and the query says so when it is reached. */
export const MAX_ROWS = 1000;

interface Area {
  label: string;
  /** [south, north, west, east], or undefined for the whole world. */
  box?: [number, number, number, number];
}

export const AREAS: Record<AreaKey, Area> = {
  turkey: { label: 'Türkiye ve çevresi', box: [35.5, 42.5, 25.5, 45] },
  marmara: { label: 'Marmara', box: [39.8, 41.7, 26, 31] },
  aegean: { label: 'Ege', box: [35.5, 40, 25, 30] },
  world: { label: 'Dünya' },
};

export interface EmscFeature {
  id?: string;
  properties?: Partial<{
    unid: string;
    time: string;
    mag: number;
    flynn_region: string;
    lat: number;
    lon: number;
    depth: number;
    auth: string;
    lastupdate: string;
  }>;
}

export function buildHistoryUrl(apiUrl: string, query: QuakeQuery, from: number, to: number, limit = MAX_ROWS): string {
  const params = new URLSearchParams({
    format: 'json',
    orderby: 'time',
    limit: String(limit),
    // The service expects UTC without the trailing Z.
    start: new Date(from).toISOString().slice(0, 19),
    end: new Date(to).toISOString().slice(0, 19),
    minmag: String(query.minMagnitude),
  });
  const box = AREAS[query.area].box;
  if (box) {
    ['minlat', 'maxlat', 'minlon', 'maxlon'].forEach((name, i) => params.set(name, String(box[i])));
  }
  return `${apiUrl}?${params}`;
}

/** The API and the stream send the same feature shape. Incomplete ones give undefined. */
export function toQuake(feature: EmscFeature | undefined): Quake | undefined {
  const p = feature?.properties;
  const id = p?.unid ?? feature?.id;
  const time = Date.parse(p?.time ?? '');
  if (!p || !id || !Number.isFinite(time)) {
    return undefined;
  }
  if (typeof p.mag !== 'number' || typeof p.lat !== 'number' || typeof p.lon !== 'number') {
    return undefined;
  }
  return {
    id,
    time,
    magnitude: p.mag,
    region: describePlace(p.flynn_region ?? '', p.lat, p.lon),
    lat: p.lat,
    lon: p.lon,
    depth: p.depth ?? null,
    agency: p.auth ?? '',
    updated: Date.parse(p.lastupdate ?? '') || 0,
  };
}

/** The stream carries the whole world, so the query's own filters are applied here. */
export function matchesQuery(quake: Quake, query: QuakeQuery): boolean {
  const box = AREAS[query.area].box;
  const inside = !box || (quake.lat >= box[0] && quake.lat <= box[1] && quake.lon >= box[2] && quake.lon <= box[3]);
  return inside && quake.magnitude >= query.minMagnitude;
}

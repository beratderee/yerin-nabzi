import { distanceKm, PLACES } from 'yerin-nabzi-shared/src/geo';
import { buildHistoryUrl, EmscFeature, toQuake } from 'yerin-nabzi-datasource/src/lib/emsc';
import { DEFAULT_API_URL, DEFAULT_QUERY, Quake } from 'yerin-nabzi-datasource/src/types';
import { Wishes } from './types';

const MAX_ROWS = 5000;

/** Earthquakes of magnitude 3 or more in and around Turkey, newest first. */
export async function loadQuakes(from: number, to: number): Promise<Quake[]> {
  const url = buildHistoryUrl(DEFAULT_API_URL, { ...DEFAULT_QUERY, refId: 'haberci' }, from, to, MAX_ROWS);
  const answer = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!answer.ok) {
    throw new Error(`EMSC HTTP ${answer.status}`);
  }
  // EMSC answers 204 with no body when nothing matches.
  const body = answer.status === 204 ? {} : ((await answer.json()) as { features?: EmscFeature[] });
  return (body.features ?? []).map(toQuake).filter((quake) => quake !== undefined);
}

export function distanceTo(quake: Pick<Quake, 'lat' | 'lon'>, { place }: Pick<Wishes, 'place'>): number {
  return distanceKm(quake.lat, quake.lon, PLACES[place].lat, PLACES[place].lon);
}

export function isWanted(quake: Quake, wishes: Wishes): boolean {
  const near = wishes.withinKm === null || distanceTo(quake, wishes) <= wishes.withinKm;
  return near && quake.magnitude >= wishes.minMagnitude;
}

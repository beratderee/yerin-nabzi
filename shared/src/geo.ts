const EARTH_RADIUS_KM = 6371;
/** Typical speed of S waves in the crust. Every arrival time is an estimate, not a measurement. */
export const S_WAVE_KM_PER_SECOND = 3.5;

export type PlaceKey = 'campus' | 'izmir' | 'ankara';

interface Place {
  label: string;
  /** The name with the Turkish "to" suffix, ready for a sentence. */
  toward: string;
  lat: number;
  lon: number;
}

export const PLACES: Record<PlaceKey, Place> = {
  campus: { label: 'Boğaziçi, Güney Kampüs', toward: 'kampüse', lat: 41.083, lon: 29.051 },
  izmir: { label: 'İzmir', toward: 'İzmir’e', lat: 38.423, lon: 27.143 },
  ankara: { label: 'Ankara', toward: 'Ankara’ya', lat: 39.934, lon: 32.86 },
};

export const PLACE_OPTIONS = (Object.keys(PLACES) as PlaceKey[]).map((value) => ({
  value,
  label: PLACES[value].label,
}));

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

export function waveSeconds(from: { lat: number; lon: number }, place: PlaceKey): number {
  const { lat, lon } = PLACES[place];
  return Math.round(distanceKm(from.lat, from.lon, lat, lon) / S_WAVE_KM_PER_SECOND);
}

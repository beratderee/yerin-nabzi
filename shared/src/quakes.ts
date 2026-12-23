import { DataFrame, dateTimeFormat, Field, FieldType, LoadingState } from '@grafana/data';
import { Quake, SourceInfo } from './types';

const NAMES = {
  magnitude: ['magnitude', 'mag'],
  region: ['region', 'place', 'flynn_region'],
  lat: ['lat', 'latitude'],
  lon: ['lon', 'lng', 'longitude'],
};

function findField(frame: DataFrame, names: string[]): Field | undefined {
  return frame.fields.find((field) => names.includes(field.name.toLowerCase()));
}

/** Reads earthquakes from any query result that has time, magnitude, lat and lon columns. Newest first. */
export function parseQuakes(series: DataFrame[]): Quake[] {
  const quakes: Quake[] = [];

  for (const frame of series) {
    const time = frame.fields.find((field) => field.type === FieldType.time);
    const magnitude = findField(frame, NAMES.magnitude);
    const lat = findField(frame, NAMES.lat);
    const lon = findField(frame, NAMES.lon);
    const region = findField(frame, NAMES.region);
    const id = findField(frame, ['id']);
    if (!time || !magnitude || !lat || !lon) {
      continue;
    }

    for (let i = 0; i < frame.length; i++) {
      const values = [time, magnitude, lat, lon].map((field) => field.values[i]);
      if (values.some((value) => value === null || value === undefined || !Number.isFinite(Number(value)))) {
        continue;
      }
      const [t, m, la, lo] = values.map(Number);
      quakes.push({
        id: id?.values[i] ? String(id.values[i]) : `${t}-${la}-${lo}`,
        time: t,
        magnitude: m,
        region: region?.values[i] ? String(region.values[i]) : 'Bilinmeyen bölge',
        lat: la,
        lon: lo,
      });
    }
  }

  return quakes.sort((a, b) => b.time - a.time);
}

export function readSource(series: DataFrame[]): SourceInfo {
  return series.find((frame) => frame.meta?.custom)?.meta?.custom ?? {};
}

export function formatMoment(time: number, timeZone: string): string {
  return dateTimeFormat(time, { timeZone, format: 'DD.MM.YYYY HH:mm' });
}

function statusText({ mode, link }: SourceInfo, state: LoadingState): string | undefined {
  if (mode === 'replay') {
    return state === LoadingState.Done ? 'Tekrar bitti' : 'Tekrar oynatılıyor';
  }
  if (mode === 'live' && link !== 'off') {
    return link === 'connected' ? 'Canlı' : 'Bağlanıyor';
  }
  return undefined;
}

export interface QuakeData {
  /** Newest first. */
  quakes: Quake[];
  source: SourceInfo;
  status?: string;
  /** End of the time range, moved forward by live earthquakes that arrived after the query started. */
  end: number;
}

const isHistory = (frame: DataFrame) => frame.meta?.custom?.role === 'history';

/** The past year, if the query was asked to bring it along. Newest first. */
export function readHistory(series: DataFrame[]): Quake[] {
  return parseQuakes(series.filter(isHistory));
}

export function readQuakes(series: DataFrame[], state: LoadingState, rangeEnd: number): QuakeData {
  const current = series.filter((frame) => !isHistory(frame));
  const source = readSource(current);
  const received = parseQuakes(current);
  const end = Math.max(rangeEnd, source.mode === 'live' ? (received[0]?.time ?? 0) : 0);
  return { quakes: received.filter((quake) => quake.time <= end), source, status: statusText(source, state), end };
}

/** Why there is nothing to show. A failed query must never read as "no earthquakes". */
export function emptyMessage(state: LoadingState): string {
  switch (state) {
    case LoadingState.Error:
      return 'Depremler alınamadı. İnternet bağlantını kontrol et.';
    case LoadingState.Loading:
      return 'Depremler yükleniyor.';
    default:
      return 'Bu zaman aralığında deprem yok.';
  }
}

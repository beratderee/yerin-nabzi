import { formatMagnitude } from 'yerin-nabzi-shared/src/format';
import { distanceKm } from 'yerin-nabzi-shared/src/geo';
import { Quake } from 'yerin-nabzi-shared/src/types';
import { DAY_MS, Judged, WEEK_MS } from './rhythm';

export interface Verdict {
  headline: string;
  reasons: string[];
}

const YEAR_MS = 365 * DAY_MS;
const WEEKS_PER_MONTH = 365 / 12 / 7;
const SURE = 0.8;
/** Fewer earthquakes of this size in a year than this is rare for a place. */
const USUAL_PER_YEAR = 3;

export const percent = (share: number) => `%${Math.min(99, Math.max(1, Math.round(share * 100)))}`;

/** Earthquakes near a place up to a moment, oldest first. What came later was not known then. */
export function nearby(judged: Judged[], quake: Quake, radiusKm: number): Judged[] {
  return judged.filter(
    (other) =>
      other.quake.time <= quake.time && distanceKm(other.quake.lat, other.quake.lon, quake.lat, quake.lon) <= radiusKm
  );
}

function frequency(perWeek: number): string {
  if (perWeek >= 0.95) {
    return `haftada ${Math.round(perWeek)}`;
  }
  const perMonth = perWeek * WEEKS_PER_MONTH;
  return perMonth >= 0.95 ? `ayda ${Math.round(perMonth)}` : `yılda ${Math.max(1, Math.round(perMonth * 12))}`;
}

/** How the past week compares with the usual, both within the radius. */
function describeWeek(near: Judged[], quake: Quake, start: number, radiusKm: number): string {
  const weekStart = quake.time - WEEK_MS;
  const before = near.filter((other) => other.quake.time <= weekStart).length;
  const thisWeek = `Son 7 günde ${radiusKm} km içinde ${near.length - before} deprem oldu.`;
  if (before === 0) {
    return `${thisWeek} Ondan önceki aylarda hiç olmamış.`;
  }
  return `${thisWeek} Burada genelde ${frequency((before * WEEK_MS) / (weekStart - start))} deprem olur.`;
}

export function judge(
  item: Judged,
  near: Judged[],
  start: number,
  radiusKm: number,
  formatTime: (time: number) => string
): Verdict {
  const { quake, own, root, rootShare } = item;
  const week = describeWeek(near, quake, start, radiusKm);

  if (root.id !== quake.id) {
    const sure = rootShare >= SURE;
    const smaller = quake.magnitude <= root.magnitude;
    const headline = smaller
      ? `${sure ? 'Büyük olasılıkla artçı.' : 'Artçı olabilir.'}`
      : `${sure ? 'Büyük olasılıkla bir dizinin parçası.' : 'Bir dizinin parçası olabilir.'}`;
    const first = `${formatTime(root.time)} tarihli ${formatMagnitude(root.magnitude)} depremiyle başlayan`;
    return { headline, reasons: [`${first} diziye ait olma olasılığı ${percent(rootShare)}.`, week] };
  }

  const similar = near.filter(
    (other) =>
      other.quake.id !== quake.id &&
      other.quake.magnitude >= quake.magnitude &&
      other.quake.time >= quake.time - YEAR_MS
  ).length;
  const size = `Önceki bir yılda burada bu büyüklükte ${similar === 0 ? 'deprem olmamış' : `${similar} deprem olmuş`}.`;
  return {
    headline: similar < USUAL_PER_YEAR ? 'Burası için seyrek.' : 'Burası için olağan.',
    reasons: [`Başka bir depremin tetiklemiş olma olasılığı ${percent(1 - own)}.`, size, week],
  };
}

import { Quake } from 'yerin-nabzi-shared/src/types';
import { CatalogEvent, childrenOf, learn, MIN_MAGNITUDE, Model, triggeredNear } from '../model/hawkes';
import { findOrigins } from '../model/sequences';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;
/** With less than this there is no "usual" to compare with. */
const MIN_EVENTS = 100;
const MIN_DAYS = 90;
export const NEAR_KM = 18;

/** An earthquake of the past year with what the model thinks about it. */
export interface Judged {
  quake: Quake;
  /** Probability that nothing triggered it. */
  own: number;
  /** The earthquake that most likely started its sequence. The same one if it stands alone. */
  root: Quake;
  rootShare: number;
}

/** What the model learned about earthquakes in general. */
export interface Lessons {
  count: number;
  /** Share of all earthquakes that another one triggered. */
  triggered: number;
  /** Earthquakes that one of magnitude 5 triggers directly. */
  childrenOfFive: number;
  /** Share of the triggered ones that happen within NEAR_KM. */
  near: number;
}

export interface Rhythm {
  /** Oldest first. */
  judged: Judged[];
  lessons: Lessons;
}

/** One list without repeats. Current earthquakes win, because EMSC may have revised them since. */
export function mergeCatalog(history: Quake[], current: Quake[]): Quake[] {
  const byId = new Map([...history, ...current].map((quake) => [quake.id, quake]));
  return [...byId.values()].filter((quake) => quake.magnitude >= MIN_MAGNITUDE).sort((a, b) => a.time - b.time);
}

/** Changes only when there is something new to learn from. */
export function catalogKey(catalog: Quake[]): string {
  return catalog.map((quake) => `${quake.id}:${quake.magnitude}`).join();
}

/** Undefined if the catalogue is too short to learn from. */
export function learnRhythm(catalog: Quake[], end: number): Rhythm | undefined {
  const start = catalog[0]?.time;
  if (catalog.length < MIN_EVENTS || end - start < MIN_DAYS * DAY_MS) {
    return undefined;
  }
  const events: CatalogEvent[] = catalog.map(({ time, lat, lon, magnitude }) => ({
    day: time / DAY_MS,
    lat,
    lon,
    magnitude,
  }));
  const model = learn(events, start / DAY_MS, end / DAY_MS);
  const judged = findOrigins(model).map(({ own, root, rootShare }, i) => ({
    quake: catalog[i],
    own,
    root: catalog[root],
    rootShare,
  }));
  return { judged, lessons: summarize(model) };
}

function summarize(model: Model): Lessons {
  const own = model.background.reduce((total, value) => total + value, 0);
  return {
    count: model.events.length,
    triggered: 1 - own / model.events.length,
    childrenOfFive: childrenOf(model, 5),
    near: triggeredNear(model.rangeDensity, NEAR_KM),
  };
}

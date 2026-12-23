import { DAY_MS, learnRhythm, mergeCatalog } from 'bu-normal-mi-panel/src/lib/rhythm';
import { judge, nearby, Verdict } from 'bu-normal-mi-panel/src/lib/verdict';
import { Quake } from 'yerin-nabzi-datasource/src/types';
import { loadQuakes } from './quakes';
import { formatTime } from './time';

const YEAR_MS = 400 * DAY_MS;
const KEPT_MS = 6 * 60 * 60 * 1000;
const RADIUS_KM = 100;

/** Answers "Bu normal mi?" with the same model as the panel. */
export class Explainer {
  private history?: { at: number; quakes: Quake[] };

  constructor(private readonly load = loadQuakes) {}

  /** Undefined if the past year is not available. The mail goes out without it then. */
  async explain(quake: Quake, now = Date.now()): Promise<Verdict | undefined> {
    try {
      if (!this.history || now - this.history.at > KEPT_MS) {
        this.history = { at: now, quakes: await this.load(now - YEAR_MS, now) };
      }
      const judged = learnRhythm(mergeCatalog(this.history.quakes, [quake]), now)?.judged;
      const item = judged?.find((other) => other.quake.id === quake.id);
      return judged && item
        ? judge(item, nearby(judged, quake, RADIUS_KM), judged[0].quake.time, RADIUS_KM, formatTime)
        : undefined;
    } catch (error) {
      console.error('Yorum hazırlanamadı:', error);
      return undefined;
    }
  }
}

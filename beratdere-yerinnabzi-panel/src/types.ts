import { PlaceKey } from 'yerin-nabzi-shared';

export interface PanelOptions {
  /** Shown as "Geliştiren: ..." — the assignment requires the student's own name. */
  developer: string;
  term: string;
  place: PlaceKey;
  days: number;
  showMascot: boolean;
  /** From this magnitude on, the cat and the tea are hidden and the panel gets a sober tone. */
  seriousFrom: number;
  note: string;
}

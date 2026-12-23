export interface PanelOptions {
  /** Earthquakes within this distance count as the same place. */
  radiusKm: number;
  /** From this magnitude on, the panel points to the official sources and the cat steps aside. */
  seriousFrom: number;
  developer: string;
  term: string;
}

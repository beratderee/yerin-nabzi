import { PlaceKey } from 'yerin-nabzi-shared/src/geo';

/** Who is asking, as signed by Grafana. */
export interface Person {
  login: string;
  name: string;
  email: string;
}

export interface Wishes {
  place: PlaceKey;
  minMagnitude: number;
  /** Null means anywhere in Turkey and around it. */
  withinKm: number | null;
}

export interface Subscription extends Person, Wishes {
  /** When the wishes were last saved. Earlier earthquakes are not news. */
  since: number;
}

export interface Quake {
  id: string;
  time: number;
  magnitude: number;
  region: string;
  lat: number;
  lon: number;
}

/** What the Yerin Nabzı data source says about its own result. Other sources leave it out. */
export interface SourceInfo {
  mode?: 'live' | 'history' | 'replay';
  link?: 'connected' | 'connecting' | 'off';
  minMagnitude?: number;
  /** State of the past year that can come along as a second table. */
  history?: 'loading' | 'ready' | 'failed';
  role?: 'history';
}

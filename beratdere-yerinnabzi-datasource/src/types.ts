import { DataSourceJsonData } from '@grafana/data';
import { DataQuery } from '@grafana/schema';

/** live: history plus the WebSocket stream. history: no stream. replay: the past, played back quickly. */
export type QueryMode = 'live' | 'history' | 'replay';
export type AreaKey = 'turkey' | 'marmara' | 'aegean' | 'world';

export interface QuakeQuery extends DataQuery {
  mode: QueryMode;
  area: AreaKey;
  minMagnitude: number;
  /** How long a replay takes, in seconds. */
  replaySeconds: number;
  /** Adds a second table with the past year, for panels that learn what is usual. */
  withHistory: boolean;
}

export const DEFAULT_QUERY: Omit<QuakeQuery, 'refId'> = {
  mode: 'live',
  area: 'turkey',
  minMagnitude: 3,
  replaySeconds: 30,
  withHistory: false,
};

export interface QuakeSourceOptions extends DataSourceJsonData {
  apiUrl?: string;
  socketUrl?: string;
  /** Where Grafana passes requests of the "Bana haber ver" panel on to. See routes in plugin.json. */
  mailUrl?: string;
}

export const DEFAULT_API_URL = 'https://www.seismicportal.eu/fdsnws/event/1/query';
export const DEFAULT_SOCKET_URL = 'wss://www.seismicportal.eu/standing_order/websocket';

export interface Quake {
  id: string;
  time: number;
  magnitude: number;
  region: string;
  lat: number;
  lon: number;
  depth: number | null;
  /** Agency that located the earthquake, e.g. KOERI for Kandilli. */
  agency: string;
  /** When EMSC last revised it. 0 if unknown. */
  updated: number;
}

/** How far the added history is: the panel must not mistake "not here yet" for "nothing happened". */
export type HistoryState = 'loading' | 'ready' | 'failed';

export type LinkState = 'connected' | 'connecting' | 'off';

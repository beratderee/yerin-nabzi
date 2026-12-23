import { MAP_BOUNDS, MAP_ROWS } from './mapGrid';

export type Ground = 'turkey' | 'land' | 'sea';

export interface Dot {
  /** Position on a map that is 1 wide and MAP_ASPECT high. */
  x: number;
  y: number;
  lat: number;
  lon: number;
  ground: Ground;
}

const COLUMNS = MAP_ROWS[0].length;
/** Distance between two dots on a map that is 1 wide. */
export const DOT_STEP = 1 / COLUMNS;
const ROW_STEP = (DOT_STEP * Math.sqrt(3)) / 2;
export const MAP_ASPECT = MAP_ROWS.length * ROW_STEP;

const LON_SPAN = MAP_BOUNDS.east - MAP_BOUNDS.west;
const mercator = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const inverseMercator = (y: number) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;
const TOP = mercator(MAP_BOUNDS.north);

export function project(lat: number, lon: number): { x: number; y: number } {
  return { x: (lon - MAP_BOUNDS.west) / LON_SPAN, y: (TOP - mercator(lat)) / LON_SPAN };
}

export function isOnMap(lat: number, lon: number): boolean {
  const { x, y } = project(lat, lon);
  return x >= 0 && x <= 1 && y >= 0 && y <= MAP_ASPECT;
}

const GROUNDS: Record<string, Ground> = { '#': 'turkey', '-': 'land', ' ': 'sea' };

export const DOTS: Dot[] = MAP_ROWS.flatMap((line, row) =>
  [...line].map((sign, column) => {
    const x = (column + (row % 2 ? 1 : 0.5)) * DOT_STEP;
    const y = (row + 0.5) * ROW_STEP;
    return {
      x,
      y,
      lat: inverseMercator(TOP - y * LON_SPAN),
      lon: MAP_BOUNDS.west + x * LON_SPAN,
      ground: GROUNDS[sign],
    };
  })
);

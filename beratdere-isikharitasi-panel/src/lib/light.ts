import { distanceKm, Quake, S_WAVE_KM_PER_SECOND } from 'yerin-nabzi-shared';
import { Dot } from './map';

/** The wave is shown this many times faster than it really travels. */
export const WAVE_SPEED_UP = 30;

/** Light below this stays dark. */
export const FAINT = 0.14;
/** One colour per magnitude: around 3, 4, 5, and 6 or more. */
export const LIGHT_STEPS = [
  { from: FAINT, color: '#6A3FA8', label: '3' },
  { from: 0.34, color: '#C93D83', label: '4' },
  { from: 0.58, color: '#FF7B45', label: '5' },
  { from: 0.82, color: '#FFE9A0', label: '6' },
];

export function lightStep(light: number): number {
  let step = LIGHT_STEPS.length - 1;
  while (step >= 0 && light < LIGHT_STEPS[step].from) {
    step--;
  }
  return step;
}

/** Chosen so that the colours change at 3.5, 4.5 and 5.5. */
export function strength(magnitude: number): number {
  return Math.min(1, Math.max(0.16, 0.34 + (magnitude - 3.5) * 0.24));
}

/** How far the glow reaches. A drawing choice, not a felt area. */
function reachKm(magnitude: number): number {
  return 20 * 2 ** (magnitude - 3);
}

/** The glow every earthquake leaves on the map. The strongest one wins at each dot. */
export function emberLight(dots: Dot[], quakes: Quake[]): Float32Array {
  const light = new Float32Array(dots.length);
  for (const quake of quakes) {
    const peak = strength(quake.magnitude);
    const reach = reachKm(quake.magnitude);
    let nearest = -1;
    let nearestKm = reach * 2 + 20;
    dots.forEach((dot, i) => {
      // One degree of latitude is 111 km, which rules out most dots cheaply.
      if (Math.abs(dot.lat - quake.lat) * 111 > reach * 2 + 20) {
        return;
      }
      const km = distanceKm(dot.lat, dot.lon, quake.lat, quake.lon);
      light[i] = Math.max(light[i], peak * Math.exp(-((km / reach) ** 2)));
      if (km < nearestKm) {
        nearest = i;
        nearestKm = km;
      }
    });
    // An epicentre between two dots would look weaker than it was.
    if (nearest >= 0) {
      light[nearest] = Math.max(light[nearest], peak);
    }
  }
  return light;
}

const FRONT_KM = 24;
const TRAIL_KM = 70;
const FADE_KM = 900;
/** Just above FAINT, so a small earthquake still sends a visible ring. */
const WEAKEST_FRONT = 0.17;

/** Starts in the colour of its magnitude and dims on the way. */
function frontLight(magnitude: number, frontKm: number): number {
  return Math.max(WEAKEST_FRONT, strength(magnitude) * Math.exp(-frontKm / FADE_KM));
}

export function waveFrontKm(realSeconds: number): number {
  return realSeconds * S_WAVE_KM_PER_SECOND;
}

export function waveLight(dotKm: number, frontKm: number, magnitude: number): number {
  const offset = dotKm - frontKm;
  const width = offset > 0 ? FRONT_KM : TRAIL_KM;
  return frontLight(magnitude, frontKm) * Math.exp(-((offset / width) ** 2));
}

/** Bigger earthquakes send their ring further. */
export function isWaveVisible(frontKm: number, magnitude: number): boolean {
  return frontKm < Math.max(300, 500 + (magnitude - 3) * 400);
}

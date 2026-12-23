import { emberLight, FAINT, LIGHT_STEPS, lightStep, strength, waveLight } from './light';
import { Dot, DOTS, isOnMap, project } from './map';

function nearestDot(lat: number, lon: number): Dot {
  const point = project(lat, lon);
  const distance = (dot: Dot) => Math.hypot(dot.x - point.x, dot.y - point.y);
  return DOTS.reduce((best, dot) => (distance(dot) < distance(best) ? dot : best));
}

describe('map', () => {
  it.each([
    ['Ankara', 39.93, 32.86, 'turkey'],
    ['Edirne', 41.6, 26.7, 'turkey'],
    ['Van', 38.4, 43.6, 'turkey'],
    ['the Black Sea', 42.3, 33, 'sea'],
    ['the sea of Marmara', 40.75, 28.2, 'sea'],
    ['Syria', 35.5, 38, 'land'],
  ])('puts %s on the right ground', (_, lat, lon, ground) => {
    expect(nearestDot(lat, lon).ground).toBe(ground);
  });

  it('knows what is outside', () => {
    expect(isOnMap(39, 35)).toBe(true);
    expect(isOnMap(-12, 100)).toBe(false);
  });
});

describe('light', () => {
  const quake = { id: 'a', time: 0, region: '', lat: 38.95, lon: 27.4 };

  it.each([
    [3, '3'],
    [4.3, '4'],
    [5.2, '5'],
    [5.7, '6'],
  ])('gives magnitude %s the colour of %s', (magnitude, label) => {
    expect(LIGHT_STEPS[lightStep(strength(magnitude))].label).toBe(label);
    const brightest = Math.max(...emberLight(DOTS, [{ ...quake, magnitude }]));
    expect(LIGHT_STEPS[lightStep(brightest)].label).toBe(label);
  });

  it('spreads a bigger earthquake over more dots', () => {
    const lit = (magnitude: number) => emberLight(DOTS, [{ ...quake, magnitude }]).filter((v) => v > 0.14).length;
    expect(lit(5.7)).toBeGreaterThan(lit(4) * 3);
  });

  it('is brightest at the wave front and fades on the way', () => {
    expect(waveLight(200, 200, 4)).toBeGreaterThan(waveLight(300, 200, 4));
    expect(waveLight(200, 200, 5)).toBeGreaterThan(waveLight(600, 600, 5));
    expect(waveLight(600, 600, 3)).toBeGreaterThan(FAINT);
  });
});

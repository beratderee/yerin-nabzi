import { childrenOf, learn, triggeredWithin, WINDOW_DAYS } from './hawkes';
import { findOrigins } from './sequences';
import { simulate } from './simulate';

const DAYS = 400;

describe('learning from a catalogue whose truth is known', () => {
  const truth = simulate(7, { days: DAYS, steady: 500, productivity: 0.3, growth: 1 });
  const model = learn(truth, 0, DAYS);
  const origins = findOrigins(model);

  it('finds how much is triggered', () => {
    const real = truth.filter((event) => event.triggered).length / truth.length;
    const learned = 1 - model.background.reduce((total, own) => total + own, 0) / truth.length;
    expect(real).toBeGreaterThan(0.3);
    expect(Math.abs(learned - real)).toBeLessThan(0.1);
  });

  it('tells triggered earthquakes from independent ones', () => {
    const right = truth.filter((event, i) => event.triggered === origins[i].own < 0.5).length;
    expect(right / truth.length).toBeGreaterThan(0.75);
  });

  it('is rarely wrong when it is sure that an earthquake was triggered', () => {
    const called = truth.filter((_, i) => origins[i].own <= 0.2);
    expect(called.length).toBeGreaterThan(100);
    expect(called.filter((event) => event.triggered).length / called.length).toBeGreaterThan(0.9);
  });

  it('learns that larger earthquakes trigger more', () => {
    expect(childrenOf(model, 5)).toBeGreaterThan(3 * childrenOf(model, 3));
  });

  it('keeps its shapes proper distributions', () => {
    expect(triggeredWithin(model.timeDensity, WINDOW_DAYS)).toBeCloseTo(1);
    expect(origins.every((origin) => origin.own >= 0 && origin.own <= 1 && origin.rootShare <= 1.000001)).toBe(true);
  });
});

it.each([1, 2, 3])('does not see sequences where there are none (catalogue %i)', (seed) => {
  const steady = simulate(seed, { days: DAYS, steady: 600, productivity: 0, growth: 1 });
  const model = learn(steady, 0, DAYS);
  const triggered = 1 - model.background.reduce((total, own) => total + own, 0) / steady.length;
  expect(triggered).toBeLessThan(0.1);
});

it('traces an aftershock of an aftershock back to the first earthquake', () => {
  const quiet = simulate(5, { days: 300, steady: 200, productivity: 0, growth: 1 });
  const at = (day: number, magnitude: number, shift = 0) => ({ day, lat: 40 + shift, lon: 35, magnitude });
  const events = [...quiet, at(350, 5.8), ...Array.from({ length: 14 }, (_, i) => at(350.02 + i * 0.3, 3.2, 0.02))];
  const origins = findOrigins(learn(events, 0, 360));
  const main = quiet.length;
  expect(origins[main].own).toBeGreaterThan(0.8);
  expect(origins[main].root).toBe(main);
  origins.slice(main + 1).forEach((origin) => {
    expect(origin.root).toBe(main);
    expect(origin.rootShare).toBeGreaterThan(0.6);
  });
});

import { type CatalogEvent, MIN_MAGNITUDE } from './hawkes';

/** Small seeded generator, so a test sees the same earthquakes every time. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Simulated extends CatalogEvent {
  /** The truth the model has to find on its own. */
  triggered: boolean;
}

/** Makes up a catalogue whose triggering is known. For tests only, nothing here reaches the panel. */
export function simulate(
  seed: number,
  options: { days: number; steady: number; productivity: number; growth: number }
) {
  const random = randomFrom(seed);
  const magnitude = () => Math.min(6.5, MIN_MAGNITUDE - Math.log10(1 - random()));
  const faults = Array.from({ length: 40 }, () => ({ lat: 36 + random() * 6, lon: 26 + random() * 18 }));

  const all: Simulated[] = Array.from({ length: options.steady }, () => {
    const fault = faults[Math.floor(random() * faults.length)];
    return {
      day: random() * options.days,
      lat: fault.lat + (random() - 0.5) * 0.4,
      lon: fault.lon + (random() - 0.5) * 0.4,
      magnitude: magnitude(),
      triggered: false,
    };
  });

  // Every earthquake can trigger others, and so can those: the list grows while it is read.
  for (const parent of all) {
    const mean = options.productivity * Math.exp(options.growth * (parent.magnitude - MIN_MAGNITUDE));
    let left = Math.exp(-mean);
    for (let chance = random(); chance > left; chance *= random()) {
      const delay = 0.01 * (Math.pow(20_000, random()) - 1);
      const distance = 3 + 25 * random() ** 3;
      const angle = random() * 2 * Math.PI;
      const day = parent.day + delay;
      if (day < options.days) {
        all.push({
          day,
          lat: parent.lat + (distance * Math.sin(angle)) / 111,
          lon: parent.lon + (distance * Math.cos(angle)) / 86,
          magnitude: magnitude(),
          triggered: true,
        });
      }
    }
  }
  return all.sort((a, b) => a.day - b.day);
}

// Measures the model on earthquakes it has never seen. Run it with: npm run evaluate
// It downloads the last year from EMSC, or reads a saved answer: npm run evaluate -- saved.json
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

// The sources import without file extensions, as webpack expects. Node needs a hint for that.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      return /\.\w+$/.test(specifier) ? next(specifier, context) : next(`${specifier}.ts`, context);
    }
  },
});
const { backgroundRate, childrenOf, expectedCount, learn, triggeredWithin, triggerRate } =
  await import('../src/model/hawkes.ts');

const { simulate } = await import('../src/model/simulate.ts');

const DAY = 86_400_000;
const BOX = 'minlat=35.5&maxlat=42.5&minlon=25.5&maxlon=45';

async function loadYear() {
  const saved = process.argv[2];
  const start = new Date(Date.now() - 365 * DAY).toISOString().slice(0, 19);
  const url = `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=5000&minmag=3&${BOX}&start=${start}`;
  const body = saved ? JSON.parse(readFileSync(saved, 'utf8')) : await (await fetch(url)).json();
  return body.features
    .map(({ properties: p }) => ({ day: Date.parse(p.time) / DAY, lat: p.lat, lon: p.lon, magnitude: p.mag }))
    .sort((a, b) => a.day - b.day);
}

const all = await loadYear();
const TEST_DAYS = 30;
const FOLDS = 6;
const last = all.at(-1).day;
const sum = (values) => values.reduce((total, value) => total + value, 0);

/** Learns from everything before `split` and scores the month after it. */
function testMonth(split) {
  const training = all.filter((event) => event.day < split);
  const history = all.filter((event) => event.day < split + TEST_DAYS);
  const test = history.slice(training.length);
  const start = training[0].day;

  const began = performance.now();
  const model = learn(training, start, split);
  const seconds = (performance.now() - began) / 1000;

  // The model sees new earthquakes as they happen, but what it learned stays fixed.
  const rateAt = (event) =>
    backgroundRate(model, event.lat, event.lon) + sum(history.map((parent) => triggerRate(model, parent, event)));
  const steadyModel = { ...model, background: training.map(() => 1) };
  const steadyCount = (training.length / (split - start)) * TEST_DAYS;
  const modelCount = expectedCount(model, history, split, split + TEST_DAYS);

  // Log-likelihood of a point process: the log rate at each earthquake, minus the expected number.
  const ours = sum(test.map((event) => Math.log(rateAt(event)))) - modelCount;
  const steady = sum(test.map((event) => Math.log(backgroundRate(steadyModel, event.lat, event.lon)))) - steadyCount;
  return {
    split,
    model,
    seconds,
    learnedFrom: training.length,
    tested: test.length,
    modelCount,
    steadyCount,
    gain: ours - steady,
  };
}

const folds = Array.from({ length: FOLDS }, (_, i) => testMonth(last - (FOLDS - i) * TEST_DAYS));
console.log('Month from   learned  tested  expected(model)  expected(steady)  gain per earthquake (nats)');
for (const fold of folds) {
  const month = new Date(fold.split * DAY).toISOString().slice(0, 10);
  const cells = [fold.learnedFrom, fold.tested, fold.modelCount.toFixed(0), fold.steadyCount.toFixed(0)];
  console.log(
    `${month}   ${cells.map((cell) => String(cell).padStart(7)).join('  ')}   ${(fold.gain / fold.tested).toFixed(2)}`
  );
}
const tested = sum(folds.map((fold) => fold.tested));
console.log(
  `\nAll months: ${tested} unseen earthquakes, gain ${(sum(folds.map((fold) => fold.gain)) / tested).toFixed(2)} nats per earthquake`
);

const { model, seconds, learnedFrom } = folds.at(-1);
const share = (value) => `${(100 * value).toFixed(0)}%`;
console.log(`\nLast model: ${learnedFrom} earthquakes, ${seconds.toFixed(2)} s, ${model.rounds} rounds`);
console.log(`Triggered by another earthquake: ${share(1 - sum(model.background) / learnedFrom)}`);
console.log(`Aftershocks of M3 / M4 / M5: ${[3, 4, 5].map((m) => childrenOf(model, m).toFixed(1)).join(' / ')}`);
console.log(
  `Aftershocks that come within 1 / 7 days: ${[1, 7].map((d) => share(triggeredWithin(model.timeDensity, d))).join(' / ')}`
);

// Simulated catalogues, where it is known which earthquake was triggered.
const triggeredShare = (learned) => 1 - sum(learned.background) / learned.events.length;
const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
const calm = seeds.map((seed) => learn(simulate(seed, { days: 400, steady: 600, productivity: 0, growth: 1 }), 0, 400));
let sure = 0;
let right = 0;
for (const seed of seeds) {
  const truth = simulate(seed + 100, { days: 400, steady: 500, productivity: 0.3, growth: 1 });
  const learned = learn(truth, 0, 400);
  const called = truth.filter((_, i) => learned.background[i] <= 0.2);
  sure += called.length;
  right += called.filter((event) => event.triggered).length;
}
console.log(
  `\nSimulated, nothing triggered: the model still calls ${share(sum(calm.map(triggeredShare)) / seeds.length)} triggered`
);
console.log(`Simulated, with aftershocks: right in ${share(right / sure)} of the cases it is at least 80% sure about`);

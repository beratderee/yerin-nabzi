import { distanceKm } from 'yerin-nabzi-shared/src/geo';

/**
 * A space-time Hawkes process, the model seismologists use for aftershocks.
 *
 * Every earthquake either belongs to the steady background of its place or was triggered by an earlier one.
 * Nobody labels which is which. The model learns it from the catalogue alone with expectation-maximisation:
 *   E step: given the current rates, how likely is each earlier earthquake to be the parent of this one?
 *   M step: given those probabilities, which rates explain the catalogue best?
 *
 * The shapes in time and distance are histograms, so they are learned and not assumed. The method follows
 * Marsan and Lengliné, "Extending Earthquakes' Reach Through Cascading", Science 319, 2008.
 */
export interface CatalogEvent {
  /** Days since any fixed moment. */
  day: number;
  lat: number;
  lon: number;
  magnitude: number;
}

export interface Model {
  /** Sorted by day. */
  events: CatalogEvent[];
  start: number;
  end: number;
  areaKm2: number;
  /** For each event, the probability that nothing triggered it. */
  background: number[];
  bandwidthKm: number[];
  /** Triggering density per day and per km², one value for each bin. */
  timeDensity: number[];
  rangeDensity: number[];
  /** An earthquake of magnitude m triggers productivity * exp(growth * (m - 3)) others on average. */
  productivity: number;
  growth: number;
  rounds: number;
}

/** Smallest magnitude the model learns from. Below it the catalogue is not complete. */
export const MIN_MAGNITUDE = 3;

/**
 * Only the last 25 days can trigger. With a longer memory the model scores a little better on unseen months, but it
 * also finds aftershocks in simulated catalogues that have none: places that are always active look like sequences.
 */
export const WINDOW_DAYS = 25;
const TIME_EDGES = [0, 0.02, 0.07, 0.25, 0.8, 2.5, 8, WINDOW_DAYS];
const RANGE_EDGES = [0, 5, 10, 18, 32, 60, 110];
const MAX_KM = RANGE_EDGES[RANGE_EDGES.length - 1];
const KM_PER_DEGREE = 111;
/** Strength of the weak prior, in earthquakes. It keeps rarely seen bins from dropping to zero. */
const PRIOR = 5;
/** The background is smoothed over the distance to this many neighbours. */
const NEIGHBOURS = 4;
const MIN_BANDWIDTH_KM = 12;
/** Share of the background that is spread evenly, because earthquakes also happen in new places. */
const EVEN_SHARE = 0.05;
const MAX_ROUNDS = 80;
const SETTLED = 0.002;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const km = (a: CatalogEvent, b: CatalogEvent) => distanceKm(a.lat, a.lon, b.lat, b.lon);
const timeWidths = TIME_EDGES.slice(1).map((edge, k) => edge - TIME_EDGES[k]);
const ringAreas = RANGE_EDGES.slice(1).map((edge, k) => Math.PI * (edge ** 2 - RANGE_EDGES[k] ** 2));

/** Starting point in time: Omori's law, about 1 / (t + c). */
const priorTime = shares(TIME_EDGES.slice(1).map((edge, k) => Math.log((edge + 0.01) / (TIME_EDGES[k] + 0.01))));
const priorRange = shares(RANGE_EDGES.slice(1).map((edge, k) => 1 / (RANGE_EDGES[k] + 10) - 1 / (edge + 10)));

function shares(values: number[]): number[] {
  const total = sum(values);
  return values.map((value) => value / total);
}

function binOf(edges: number[], value: number): number {
  return value < edges[edges.length - 1] ? edges.findIndex((edge) => value < edge) - 1 : -1;
}

/** Days of a time bin that have passed after `days` days. */
function passed(bin: number, days: number): number {
  return Math.max(0, Math.min(days, TIME_EDGES[bin + 1]) - TIME_EDGES[bin]);
}

function gaussian(distance: number, bandwidth: number): number {
  return Math.exp(-(distance ** 2) / (2 * bandwidth ** 2)) / (2 * Math.PI * bandwidth ** 2);
}

function areaOf(events: CatalogEvent[]): number {
  const lats = events.map((event) => event.lat);
  const lons = events.map((event) => event.lon);
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const width = (Math.max(...lons) - Math.min(...lons)) * Math.cos((((south + north) / 2) * Math.PI) / 180);
  return Math.max(1, (north - south) * width * KM_PER_DEGREE ** 2);
}

/** Share of the triggered earthquakes that come within the first `days` days. */
export function triggeredWithin(timeDensity: number[], days: number): number {
  return sum(timeDensity.map((density, k) => density * passed(k, days)));
}

/** Share of the triggered earthquakes that happen within `distance` km. Exact at the edges of the bins. */
export function triggeredNear(rangeDensity: number[], distance: number): number {
  return sum(rangeDensity.map((density, k) => (RANGE_EDGES[k + 1] <= distance ? density * ringAreas[k] : 0)));
}

/** How many earthquakes of magnitude 3 or more an earthquake triggers directly, on average. */
export function childrenOf(model: Pick<Model, 'productivity' | 'growth'>, magnitude: number): number {
  return model.productivity * Math.exp(model.growth * Math.max(0, magnitude - MIN_MAGNITUDE));
}

/** Rate per day and km² at which `parent` triggers earthquakes at the place and time of `child`. */
export function triggerRate(model: Model, parent: CatalogEvent, child: CatalogEvent): number {
  const days = child.day - parent.day;
  // Latitude alone rules out most pairs cheaply.
  if (days <= 0 || Math.abs(child.lat - parent.lat) * KM_PER_DEGREE > MAX_KM) {
    return 0;
  }
  const time = binOf(TIME_EDGES, days);
  const range = binOf(RANGE_EDGES, km(parent, child));
  if (time < 0 || range < 0) {
    return 0;
  }
  return childrenOf(model, parent.magnitude) * model.timeDensity[time] * model.rangeDensity[range];
}

/** Steady background rate per day and km² at a point. */
export function backgroundRate(model: Model, lat: number, lon: number): number {
  const density = sum(
    model.events.map((event, i) => {
      const distance = distanceKm(event.lat, event.lon, lat, lon);
      return model.background[i] * gaussian(distance, model.bandwidthKm[i]);
    })
  );
  const even = sum(model.background) / model.areaKm2;
  return ((1 - EVEN_SHARE) * density + EVEN_SHARE * even) / (model.end - model.start);
}

/** How many earthquakes the model expects between two days, given everything in `history`. */
export function expectedCount(model: Model, history: CatalogEvent[], from: number, to: number): number {
  const steady = (sum(model.background) / (model.end - model.start)) * (to - from);
  const triggered = history.map((event) => {
    const until = triggeredWithin(model.timeDensity, Math.max(0, to - event.day));
    const before = triggeredWithin(model.timeDensity, Math.max(0, from - event.day));
    return childrenOf(model, event.magnitude) * (until - before);
  });
  return steady + sum(triggered);
}

/** Finds how fast productivity grows with magnitude. The mean rises with growth, so halving the interval works. */
function solveGrowth(offsets: number[], children: number[], exposure: number[]): number {
  const target = sum(children.map((count, i) => count * offsets[i])) / Math.max(1e-9, sum(children));
  let low = 0;
  let high = 4;
  for (let step = 0; step < 40; step++) {
    const middle = (low + high) / 2;
    const weights = offsets.map((offset, i) => Math.exp(middle * offset) * exposure[i]);
    const mean = sum(weights.map((weight, i) => weight * offsets[i])) / sum(weights);
    if (mean < target) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
}

interface Pair {
  parent: number;
  child: number;
  time: number;
  range: number;
}

/** Everything about the distances that stays the same from round to round. */
function measure(events: CatalogEvent[]) {
  const distances = events.map((event) => Float64Array.from(events, (other) => km(event, other)));
  const bandwidthKm = distances.map((row) => {
    const nearest = [...row].sort((a, b) => a - b);
    return Math.max(MIN_BANDWIDTH_KM, nearest[Math.min(NEIGHBOURS, nearest.length - 1)]);
  });

  const pairs: Pair[] = [];
  const kernels: Array<Array<[number, number]>> = events.map(() => []);
  events.forEach((child, i) => {
    for (let j = 0; j < events.length; j++) {
      const distance = distances[i][j];
      if (j !== i && distance < bandwidthKm[j] * 5) {
        kernels[i].push([j, gaussian(distance, bandwidthKm[j])]);
      }
      if (j < i && events[j].day < child.day) {
        const time = binOf(TIME_EDGES, child.day - events[j].day);
        const range = binOf(RANGE_EDGES, distance);
        if (time >= 0 && range >= 0) {
          pairs.push({ parent: j, child: i, time, range });
        }
      }
    }
  });
  return { bandwidthKm, pairs, kernels };
}

/** Learns the model from every earthquake between two days. Events must be sorted by day. */
export function learn(events: CatalogEvent[], start: number, end: number): Model {
  const { bandwidthKm, pairs, kernels } = measure(events);
  const offsets = events.map((event) => Math.max(0, event.magnitude - MIN_MAGNITUDE));
  const model: Model = {
    events,
    start,
    end,
    areaKm2: areaOf(events),
    background: events.map(() => 0.5),
    bandwidthKm,
    timeDensity: priorTime.map((share, k) => share / timeWidths[k]),
    rangeDensity: priorRange.map((share, k) => share / ringAreas[k]),
    productivity: 0.2,
    growth: 1.5,
    rounds: 0,
  };

  while (model.rounds < MAX_ROUNDS) {
    model.rounds++;

    // E step. An event never counts towards its own background, or it would explain itself.
    const children = events.map((event) => childrenOf(model, event.magnitude));
    const all = sum(model.background);
    const own = kernels.map((near, i) => {
      const density = near.reduce((total, [j, weight]) => total + model.background[j] * weight, 0);
      const even = (all - model.background[i]) / model.areaKm2;
      return ((1 - EVEN_SHARE) * density + EVEN_SHARE * even) / (end - start);
    });
    const total = [...own];
    const rates = pairs.map((pair) => {
      const rate = children[pair.parent] * model.timeDensity[pair.time] * model.rangeDensity[pair.range];
      total[pair.child] += rate;
      return rate;
    });
    const background = own.map((rate, i) => rate / total[i]);

    // M step
    const byTime = priorTime.map((share) => share * PRIOR);
    const byRange = priorRange.map((share) => share * PRIOR);
    const byParent = events.map(() => 0);
    pairs.forEach((pair, n) => {
      const share = rates[n] / total[pair.child];
      byTime[pair.time] += share;
      byRange[pair.range] += share;
      byParent[pair.parent] += share;
    });

    // Recent earthquakes had less time to trigger others, so each bin is divided by how much of it was watched.
    const watched = timeWidths.map(
      (width, k) => PRIOR + sum(events.map((event, i) => (children[i] * passed(k, end - event.day)) / width))
    );
    model.timeDensity = shares(byTime.map((value, k) => value / watched[k])).map((share, k) => share / timeWidths[k]);
    model.rangeDensity = shares(byRange).map((share, k) => share / ringAreas[k]);

    const exposure = events.map((event) => triggeredWithin(model.timeDensity, end - event.day));
    model.growth = solveGrowth(offsets, byParent, exposure);
    model.productivity = sum(byParent) / sum(offsets.map((offset, i) => Math.exp(model.growth * offset) * exposure[i]));

    const change = Math.max(...background.map((value, i) => Math.abs(value - model.background[i])));
    model.background = background;
    if (change < SETTLED) {
      break;
    }
  }
  return model;
}

import { Model, triggerRate } from './hawkes';

export interface Origin {
  /** Probability that nothing triggered this earthquake. */
  own: number;
  /** Index of the earthquake that most likely started its sequence. Its own index if it stands alone. */
  root: number;
  rootShare: number;
}

const NEGLIGIBLE = 0.001;

/**
 * Follows the triggering back to where it began. An aftershock of an aftershock belongs to the first earthquake,
 * so the probabilities of all possible parents are passed on instead of picking one parent.
 */
export function findOrigins(model: Model): Origin[] {
  const roots: Array<Map<number, number>> = [];

  return model.events.map((event, i) => {
    const own = model.background[i];
    const rates = model.events.slice(0, i).map((parent) => triggerRate(model, parent, event));
    const total = rates.reduce((sum, rate) => sum + rate, 0);

    const chances = new Map([[i, own]]);
    rates.forEach((rate, j) => {
      const share = total > 0 ? ((1 - own) * rate) / total : 0;
      if (share > NEGLIGIBLE) {
        roots[j].forEach((chance, root) => chances.set(root, (chances.get(root) ?? 0) + share * chance));
      }
    });
    roots.push(chances);

    const [root, rootShare] = [...chances].reduce((best, entry) => (entry[1] > best[1] ? entry : best));
    return { own, root, rootShare };
  });
}

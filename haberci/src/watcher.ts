import { Explainer } from './explain';
import { quakeLetter } from './letters';
import { Send } from './mailer';
import { isWanted, loadQuakes } from './quakes';
import { Store } from './store';

/** After a longer pause, such as a closed laptop, old earthquakes are not sent as if they were new. */
const FRESH_MS = 2 * 60 * 60 * 1000;

interface Parts {
  store: Store;
  send: Send;
  explainer: Explainer;
  panelUrl: string;
  load?: typeof loadQuakes;
}

/** Looks for new earthquakes and writes to everyone who wants to know. A failed mail is tried again next time. */
export async function checkOnce({ store, send, explainer, panelUrl, load = loadQuakes }: Parts, now = Date.now()) {
  const people = store.all();
  if (people.length === 0) {
    return;
  }
  const quakes = await load(now - FRESH_MS, now);
  for (const quake of quakes.toReversed()) {
    const readers = people.filter(
      (person) => quake.time >= person.since && isWanted(quake, person) && !store.wasSent(person.login, quake.id)
    );
    const verdict = readers.length > 0 ? await explainer.explain(quake, now) : undefined;
    for (const person of readers) {
      try {
        await send(person, quakeLetter(quake, person, verdict, panelUrl));
        store.markSent(person.login, quake.id, now);
      } catch (error) {
        console.error(`${quake.id} için mail gönderilemedi:`, error);
      }
    }
  }
}

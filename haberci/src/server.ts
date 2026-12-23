import { createServer, IncomingMessage } from 'node:http';
import { PLACES } from 'yerin-nabzi-shared/src/geo';
import { Explainer } from './explain';
import { Identity } from './identity';
import { quakeLetter, welcomeLetter } from './letters';
import { Send } from './mailer';
import { isWanted, loadQuakes } from './quakes';
import { Store } from './store';
import { Person, Subscription, Wishes } from './types';

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const TRIAL_PAUSE_MS = 10_000;
const MAX_BODY = 10_000;

interface Parts {
  store: Store;
  send: Send;
  explainer: Explainer;
  identity: Identity;
  panelUrl: string;
  /** Address of the practice inbox, if mails go there and not to real people. */
  inboxUrl?: string;
  load?: typeof loadQuakes;
}

/** An answer the panel can show as it is. */
class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > MAX_BODY) {
      throw new Refusal(413, 'İstek çok büyük.');
    }
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new Refusal(400, 'İstek okunamadı.');
  }
}

function readWishes(body: unknown): Wishes {
  const { place, minMagnitude, withinKm } = (body ?? {}) as Partial<Wishes>;
  const known = typeof place === 'string' && Object.hasOwn(PLACES, place);
  const magnitudeOk = typeof minMagnitude === 'number' && minMagnitude >= 3 && minMagnitude <= 9;
  const distanceOk = withinKm === null || (typeof withinKm === 'number' && withinKm > 0 && withinKm <= 2000);
  if (!known || !magnitudeOk || !distanceOk) {
    throw new Refusal(400, 'Seçimlerden biri geçersiz.');
  }
  return { place, minMagnitude, withinKm };
}

export function createHaberci({ store, send, explainer, identity, panelUrl, inboxUrl, load = loadQuakes }: Parts) {
  const lastTrial = new Map<string, number>();

  const describe = (person: Person) => {
    const subscription = store.get(person.login);
    const wishes = subscription && {
      place: subscription.place,
      minMagnitude: subscription.minMagnitude,
      withinKm: subscription.withinKm,
    };
    return { email: subscription?.email ?? person.email, wishes: wishes ?? null, inboxUrl: inboxUrl ?? null };
  };

  const deliver = async (...mail: Parameters<Send>) => {
    try {
      await send(...mail);
    } catch (error) {
      console.error('Mail gönderilemedi:', error);
      throw new Refusal(502, 'Mail gönderilemedi. Mail kutusu çalışıyor mu?');
    }
  };

  async function subscribe(person: Person, request: IncomingMessage) {
    const known = store.get(person.login);
    const subscription: Subscription = {
      ...person,
      ...readWishes(await readBody(request)),
      since: Date.now(),
    };
    if (!known) {
      await deliver(person, welcomeLetter(subscription, panelUrl));
    }
    store.put(subscription);
    return describe(person);
  }

  /** The newest real earthquake that fits, clearly marked as a trial. */
  async function sendTrial(person: Person) {
    const subscription = store.get(person.login);
    if (!subscription) {
      throw new Refusal(409, 'Önce kaydol.');
    }
    const now = Date.now();
    if (now - (lastTrial.get(person.login) ?? 0) < TRIAL_PAUSE_MS) {
      throw new Refusal(429, 'Az önce bir deneme maili gönderdim. Birkaç saniye bekle.');
    }
    const recent = await load(now - MONTH_MS, now).catch(() => {
      throw new Refusal(502, 'Depremler alınamadı. İnternet bağlantını kontrol et.');
    });
    const quake = recent.find((item) => isWanted(item, subscription));
    if (!quake) {
      throw new Refusal(404, 'Son 30 günde seçimine uyan deprem yok.');
    }
    lastTrial.set(person.login, now);
    const verdict = await explainer.explain(quake, now);
    await deliver(subscription, quakeLetter(quake, subscription, verdict, panelUrl, true));
    return describe(person);
  }

  async function answer(request: IncomingMessage): Promise<unknown> {
    const header = request.headers['x-grafana-id'];
    const person = await identity.read(typeof header === 'string' ? header : undefined);
    if (!person) {
      throw new Refusal(403, 'Önce giriş yap.');
    }
    switch (`${request.method} ${request.url}`) {
      case 'GET /subscription':
        return describe(person);
      case 'PUT /subscription':
        return subscribe(person, request);
      case 'DELETE /subscription':
        store.remove(person.login);
        return describe(person);
      case 'POST /trial':
        return sendTrial(person);
      default:
        throw new Refusal(404, 'Böyle bir adres yok.');
    }
  }

  return createServer(async (request, response) => {
    let status = 200;
    let body: unknown;
    try {
      body = await answer(request);
    } catch (error) {
      if (!(error instanceof Refusal)) {
        console.error('Beklenmeyen hata:', error);
      }
      status = error instanceof Refusal ? error.status : 500;
      // Grafana's proxy answers with messages too. The source tells the panel which ones are meant for people.
      const message = error instanceof Refusal ? error.message : 'Mail servisinde bir hata oldu.';
      body = { source: 'haberci', message };
    }
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
  });
}

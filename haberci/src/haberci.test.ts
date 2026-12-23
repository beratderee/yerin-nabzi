import { mkdtempSync, readFileSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Quake } from 'yerin-nabzi-datasource/src/types';
import { Explainer } from './explain';
import { Identity } from './identity';
import { Letter, quakeLetter } from './letters';
import { createHaberci } from './server';
import { Store } from './store';
import { Person, Subscription } from './types';
import { checkOnce } from './watcher';

const MINUTE = 60_000;
const ayse: Person = { login: 'ayse', name: 'Ayşe', email: 'ayse@example.com' };
const wishes = { place: 'campus' as const, minMagnitude: 4, withinKm: 300 };
const subscription = (patch: Partial<Subscription> = {}): Subscription => ({ ...ayse, ...wishes, since: 0, ...patch });

const quakeAt = (id: string, magnitude: number, minutesAgo: number, lat = 40.7, lon = 29.2): Quake => ({
  id,
  time: Date.now() - minutesAgo * MINUTE,
  magnitude,
  region: 'Yalova yakınları',
  lat,
  lon,
  depth: 8,
  agency: 'KOERI',
  updated: 0,
});

function setUp(quakes: Quake[] = []) {
  const file = join(mkdtempSync(join(tmpdir(), 'haberci-')), 'veri', 'abonelikler.json');
  const store = new Store(file);
  const mails: Array<{ to: string; letter: Letter }> = [];
  const send = jest.fn(async (to: Person, letter: Letter) => void mails.push({ to: to.email, letter }));
  const load = jest.fn(async () => quakes);
  const explainer = new Explainer(async () => []);
  return { file, store, mails, send, load, explainer, panelUrl: 'http://localhost:3000/d/yerin-nabzi' };
}

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));

describe('watching', () => {
  it('writes once about each earthquake that fits', async () => {
    const parts = setUp([
      quakeAt('wanted', 4.2, 10),
      quakeAt('small', 3.4, 10),
      quakeAt('far', 5.5, 10, 38.5, 43.4),
      quakeAt('before', 4.8, 60),
    ]);
    parts.store.put(subscription({ since: Date.now() - 30 * MINUTE }));
    await checkOnce(parts);
    await checkOnce(parts);
    expect(parts.mails.map(({ letter }) => letter.subject)).toEqual(['Yalova yakınları, 4,2 büyüklüğünde deprem']);
  });

  it('remembers after a restart what it has sent', async () => {
    const parts = setUp([quakeAt('wanted', 4.2, 10)]);
    parts.store.put(subscription());
    await checkOnce(parts);
    await checkOnce({ ...parts, store: new Store(parts.file) });
    expect(parts.mails).toHaveLength(1);
  });

  it('tries again when a mail could not be sent, without holding up the others', async () => {
    const parts = setUp([quakeAt('wanted', 4.2, 10)]);
    parts.store.put(subscription());
    parts.store.put(subscription({ login: 'can', name: 'Can', email: 'can@example.com' }));
    parts.send.mockRejectedValueOnce(new Error('SMTP'));
    await checkOnce(parts);
    expect(parts.mails.map(({ to }) => to)).toEqual(['can@example.com']);
    await checkOnce(parts);
    expect(parts.mails.map(({ to }) => to)).toEqual(['can@example.com', 'ayse@example.com']);
  });

  it('asks EMSC nothing while nobody is subscribed', async () => {
    const parts = setUp();
    await checkOnce(parts);
    expect(parts.load).not.toHaveBeenCalled();
  });
});

describe('letters', () => {
  it('points to the official sources and drops the cat from magnitude 5 on', () => {
    const strong = quakeLetter(quakeAt('a', 5.2, 1), subscription(), undefined, 'http://x');
    const light = quakeLetter(quakeAt('b', 4.2, 1), subscription(), undefined, 'http://x');
    expect([strong.calm, light.calm]).toEqual([true, false]);
    expect(strong.text).toContain('AFAD ve Kandilli');
    expect(light.text).not.toContain('AFAD ve Kandilli');
    [strong, light].forEach(({ text }) => expect(text).toContain('Geliştiren: Berat Dere, Güz 2026'));
  });

  it('carries the answer of the model and marks a trial as one', () => {
    const verdict = { headline: 'Burası için olağan.', reasons: ['Neden bir.'] };
    const { subject, html, text } = quakeLetter(quakeAt('a', 4.2, 1), subscription(), verdict, 'http://x', true);
    expect(subject).toMatch(/^Deneme: /);
    expect(html).toContain('Bu bir deneme maili');
    expect(html).toContain('Burası için olağan.');
    expect(text).toContain('Neden bir.');
  });
});

describe('the service', () => {
  const servers: Array<ReturnType<typeof createHaberci>> = [];
  afterEach(() => servers.splice(0).forEach((server) => server.close()));

  async function start(parts: ReturnType<typeof setUp>) {
    const identity = { read: async () => ayse } as unknown as Identity;
    const server = createHaberci({ ...parts, identity, inboxUrl: 'http://localhost:8025' });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    return async (method: string, path: string, body?: unknown) => {
      const text = body === undefined || typeof body === 'string' ? body : JSON.stringify(body);
      const answer = await fetch(`http://127.0.0.1:${port}${path}`, { method, body: text });
      return { status: answer.status, body: (await answer.json()) as Record<string, unknown> };
    };
  }

  it('turns away visitors who are not signed in', async () => {
    const parts = setUp();
    const identity = { read: async () => undefined } as unknown as Identity;
    const server = createHaberci({ ...parts, identity });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const answer = await fetch(`http://127.0.0.1:${port}/subscription`, {
      method: 'PUT',
      body: JSON.stringify(wishes),
    });
    expect(answer.status).toBe(403);
    expect(parts.store.all()).toEqual([]);
  });

  it('subscribes, welcomes once, changes and unsubscribes', async () => {
    const parts = setUp();
    const ask = await start(parts);
    expect((await ask('GET', '/subscription')).body).toMatchObject({ email: 'ayse@example.com', wishes: null });

    expect((await ask('PUT', '/subscription', wishes)).body).toMatchObject({ wishes });
    expect((await ask('PUT', '/subscription', { ...wishes, minMagnitude: 5 })).body).toMatchObject({
      wishes: { minMagnitude: 5 },
    });
    expect(parts.mails.map(({ letter }) => letter.subject)).toEqual(['Yerin Nabzı: kaydın tamam']);
    expect(JSON.parse(readFileSync(parts.file, 'utf8')).subscriptions).toHaveLength(1);

    expect((await ask('DELETE', '/subscription')).body).toMatchObject({ wishes: null });
    expect(parts.store.all()).toEqual([]);
  });

  it('only ever writes to the address Grafana vouches for', async () => {
    const parts = setUp();
    const ask = await start(parts);
    await ask('PUT', '/subscription', { ...wishes, email: 'baskasi@example.com', login: 'admin' });
    expect(parts.mails[0].to).toBe('ayse@example.com');
    expect(parts.store.get('admin')).toBeUndefined();
  });

  it.each([
    ['an unknown place', { ...wishes, place: 'constructor' }],
    ['a magnitude below 3', { ...wishes, minMagnitude: 1 }],
    ['a missing distance', { place: 'campus', minMagnitude: 4 }],
    ['no JSON', '{oops'],
  ])('refuses %s', async (_, body) => {
    const parts = setUp();
    const ask = await start(parts);
    expect((await ask('PUT', '/subscription', body)).status).toBe(400);
    expect(parts.store.all()).toEqual([]);
  });

  it('sends a trial with the newest earthquake that fits, but not again and again', async () => {
    const parts = setUp([quakeAt('small', 3.2, 60), quakeAt('fits', 4.6, 5000)]);
    parts.store.put(subscription());
    const ask = await start(parts);
    expect((await ask('POST', '/trial')).status).toBe(200);
    expect(parts.mails[0].letter.subject).toBe('Deneme: Yalova yakınları, 4,6 büyüklüğünde deprem');
    expect((await ask('POST', '/trial')).status).toBe(429);
    expect(parts.mails).toHaveLength(1);
  });

  it('says so when nothing fits or the mail cannot be sent', async () => {
    const quiet = setUp();
    quiet.store.put(subscription());
    expect((await (await start(quiet))('POST', '/trial')).body.message).toContain('uyan deprem yok');

    const broken = setUp();
    broken.send.mockRejectedValue(new Error('SMTP'));
    expect((await (await start(broken))('PUT', '/subscription', wishes)).status).toBe(502);
    expect(broken.store.all()).toEqual([]);
  });
});

import { generateKeyPairSync, KeyObject, sign } from 'node:crypto';
import { Identity } from './identity';

const NOW = Date.UTC(2026, 11, 23);
const grafana = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const stranger = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const person = { type: 'user', username: 'ayse', name: 'Ayşe', email: 'ayse@example.com', exp: NOW / 1000 + 600 };

function token(claims: object, key: KeyObject = grafana.privateKey, header: object = { alg: 'ES256', kid: 'k1' }) {
  const text = [header, claims].map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.');
  const signature = sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' });
  return `${text}.${signature.toString('base64url')}`;
}

const keys = [{ ...grafana.publicKey.export({ format: 'jwk' }), kid: 'k1' }];
const fetchMock = jest.fn(async () => ({ json: async () => ({ keys }) }));

beforeEach(() => {
  fetchMock.mockClear();
  Object.assign(globalThis, { fetch: fetchMock });
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

it('accepts what Grafana signed and asks for the key only once', async () => {
  const identity = new Identity('http://grafana');
  const expected = { login: 'ayse', name: 'Ayşe', email: 'ayse@example.com' };
  expect(await identity.read(token(person), NOW)).toEqual(expected);
  expect(await identity.read(token(person), NOW)).toEqual(expected);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it.each<[string, string | undefined]>([
  ['no token', undefined],
  ['something that is not a token', 'a.b.c'],
  ['a token signed by someone else', token(person, stranger.privateKey)],
  ['an unsigned token', token(person, grafana.privateKey, { alg: 'none', kid: 'k1' })],
  ['an unknown key', token(person, grafana.privateKey, { alg: 'ES256', kid: 'k2' })],
  ['an expired token', token({ ...person, exp: NOW / 1000 - 1 })],
  ['an anonymous visitor', token({ ...person, type: 'anonymous' })],
  ['someone without an address', token({ ...person, email: '' })],
])('refuses %s', async (_, value) => {
  expect(await new Identity('http://grafana').read(value, NOW)).toBeUndefined();
});

it('refuses a token whose content was changed after signing', async () => {
  const [header, , signature] = token(person).split('.');
  const changed = Buffer.from(JSON.stringify({ ...person, username: 'admin' })).toString('base64url');
  expect(await new Identity('http://grafana').read(`${header}.${changed}.${signature}`, NOW)).toBeUndefined();
});

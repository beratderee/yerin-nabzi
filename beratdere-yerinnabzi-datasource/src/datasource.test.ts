import { DataQueryRequest, DataQueryResponse, DataSourceInstanceSettings, dateTime, LoadingState } from '@grafana/data';
import { DataSource } from './datasource';
import { EmscFeature } from './lib/emsc';
import { DEFAULT_QUERY, QuakeQuery, QuakeSourceOptions } from './types';

const fetchMock = jest.fn();
class FakeSocket {
  static all: FakeSocket[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;
  closed = false;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  close() {
    this.closed = true;
  }
  send(action: string, data: EmscFeature) {
    this.onmessage?.({ data: JSON.stringify({ action, data }) });
  }
}

const NOW = Date.UTC(2026, 11, 23, 18);
const HOUR = 60 * 60 * 1000;

function feature(id: string, mag: number, hoursAgo: number, flynn_region = 'AEGEAN SEA'): EmscFeature {
  const time = new Date(NOW - hoursAgo * HOUR).toISOString();
  return { id, properties: { unid: id, time, mag, flynn_region, lat: 38.5, lon: 26.5, depth: 7, auth: 'KOERI' } };
}

function request(patch: Partial<QuakeQuery> = {}, rawTo = 'now'): DataQueryRequest<QuakeQuery> {
  const from = dateTime(NOW - 24 * HOUR);
  const to = dateTime(NOW);
  return {
    targets: [{ ...DEFAULT_QUERY, refId: 'A', ...patch }],
    range: { from, to, raw: { from: 'now-24h', to: rawTo } },
  } as DataQueryRequest<QuakeQuery>;
}

function start(req: DataQueryRequest<QuakeQuery>) {
  const source = new DataSource({ jsonData: {} } as DataSourceInstanceSettings<QuakeSourceOptions>);
  const responses: DataQueryResponse[] = [];
  let completed = false;
  const subscription = source
    .query(req)
    .subscribe({ next: (response) => responses.push(response), complete: () => (completed = true) });
  const last = () => responses[responses.length - 1];
  return {
    responses,
    last,
    isCompleted: () => completed,
    ids: () => last().data[0].fields.find((field: { name: string }) => field.name === 'id').values,
    stop: () => subscription.unsubscribe(),
  };
}

const settle = () => jest.advanceTimersByTimeAsync(0);
const outlastRetries = () => jest.advanceTimersByTimeAsync(6000);
const reply = (...features: EmscFeature[]) =>
  Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ features }) });

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  FakeSocket.all = [];
  fetchMock.mockReset();
  Object.assign(globalThis, { WebSocket: FakeSocket, fetch: fetchMock });
  AbortSignal.timeout ??= () => new AbortController().signal;
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

describe('history', () => {
  it('returns the rows oldest first and opens no socket', async () => {
    fetchMock.mockReturnValue(reply(feature('new', 4, 1), feature('old', 3.2, 5)));
    const run = start(request({ mode: 'history' }));
    await settle();
    expect(run.ids()).toEqual(['old', 'new']);
    expect(run.last().state).toBe(LoadingState.Done);
    expect(run.isCompleted()).toBe(true);
    expect(FakeSocket.all).toHaveLength(0);
  });

  it('treats an empty 204 answer as no earthquakes', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204, json: () => Promise.reject(new Error('no body')) });
    const run = start(request({ mode: 'history' }));
    await settle();
    expect(run.last().data[0]).toHaveLength(0);
    expect(run.last().errors).toBeUndefined();
  });

  it.each([
    ['a refusal', () => Promise.resolve({ ok: false, status: 400 }), 'HTTP 400'],
    ['no network', () => Promise.reject(new TypeError('Failed to fetch')), 'ulaşılamadı'],
  ])('explains %s', async (_, answer, text) => {
    fetchMock.mockImplementation(answer);
    const run = start(request({ mode: 'history' }));
    await outlastRetries();
    expect(run.last().state).toBe(LoadingState.Error);
    expect(run.last().errors?.[0].message).toContain(text);
  });

  it.each([
    ['a busy server', () => Promise.resolve({ ok: false, status: 503 })],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('tries again after %s', async (_, answer) => {
    fetchMock.mockImplementationOnce(answer).mockReturnValue(reply(feature('now', 4, 1)));
    const run = start(request({ mode: 'live' }));
    await settle();
    expect(run.responses).toHaveLength(0);
    await outlastRetries();
    expect(run.ids()).toEqual(['now']);
    expect(run.last().errors).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not repeat a request that EMSC calls wrong', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 400 });
    start(request({ mode: 'history' }));
    await outlastRetries();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not wait for new earthquakes when the range ended in the past', async () => {
    fetchMock.mockReturnValue(reply());
    const run = start(request({ mode: 'live' }, 'now-1h'));
    await settle();
    expect(run.isCompleted()).toBe(true);
    expect(FakeSocket.all).toHaveLength(0);
  });
});

describe('live', () => {
  it('adds, revises and removes earthquakes from the stream', async () => {
    fetchMock.mockReturnValue(reply(feature('a', 3.5, 2)));
    const run = start(request());
    await settle();
    const [socket] = FakeSocket.all;
    socket.onopen?.();
    expect(run.last().state).toBe(LoadingState.Streaming);
    expect(run.last().data[0].meta.custom.link).toBe('connected');

    socket.send('create', feature('b', 4.1, 0));
    expect(run.ids()).toEqual(['a', 'b']);

    socket.send('create', feature('small', 2, 0));
    socket.onmessage?.({ data: 'not json' });
    expect(run.ids()).toEqual(['a', 'b']);

    socket.send('update', feature('b', 2.6, 0));
    expect(run.ids()).toEqual(['a']);
    run.stop();
  });

  it('keeps an earthquake that arrives before the history does', async () => {
    let answer: (value: unknown) => void = () => undefined;
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const run = start(request());
    FakeSocket.all[0].onopen?.();
    FakeSocket.all[0].send('create', feature('early', 4, 0));
    expect(run.responses).toHaveLength(0);
    answer(await reply(feature('a', 3.5, 2)));
    await settle();
    expect(run.ids()).toEqual(['a', 'early']);
    run.stop();
  });

  it('reconnects after a drop and fetches what it missed', async () => {
    fetchMock.mockReturnValueOnce(reply(feature('a', 3.5, 2)));
    const run = start(request());
    await settle();
    FakeSocket.all[0].onopen?.();
    FakeSocket.all[0].onclose?.();
    expect(run.last().data[0].meta.custom.link).toBe('connecting');
    expect(run.last().data[0].meta.notices).toHaveLength(1);
    expect(run.ids()).toEqual(['a']);

    fetchMock.mockReturnValueOnce(reply(feature('missed', 3.9, 0), feature('a', 3.5, 2)));
    await jest.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.all[1].onopen?.();
    await settle();
    expect(run.ids()).toEqual(['a', 'missed']);
    expect(run.last().data[0].meta.notices).toHaveLength(0);
    run.stop();
  });

  it('closes the socket shortly after the last panel leaves', async () => {
    fetchMock.mockReturnValue(reply());
    const run = start(request());
    await settle();
    run.stop();
    expect(FakeSocket.all[0].closed).toBe(false);
    await jest.advanceTimersByTimeAsync(5000);
    expect(FakeSocket.all[0].closed).toBe(true);
  });
});

describe('replay', () => {
  it('reveals the range step by step, marked as a replay', async () => {
    fetchMock.mockReturnValue(reply(feature('late', 4, 1), feature('early', 3.2, 23)));
    const run = start(request({ mode: 'replay', replaySeconds: 10 }));
    await jest.advanceTimersByTimeAsync(2000);
    expect(run.ids()).toEqual(['early']);
    expect(run.last().state).toBe(LoadingState.Streaming);
    expect(run.last().data[0].meta.custom.mode).toBe('replay');
    await jest.advanceTimersByTimeAsync(8000);
    expect(run.ids()).toEqual(['early', 'late']);
    expect(run.last().state).toBe(LoadingState.Done);
    expect(run.isCompleted()).toBe(true);
  });
});

describe('added history', () => {
  const rows = (run: ReturnType<typeof start>) => run.last().data.map((frame) => frame.length);
  const state = (run: ReturnType<typeof start>) => run.last().data[0].meta.custom.history;

  it('comes as a second, marked table and does not hold up the first', async () => {
    let answer: (value: unknown) => void = () => undefined;
    fetchMock.mockImplementation((url: string) =>
      url.includes('limit=5000') ? new Promise((resolve) => (answer = resolve)) : reply(feature('now', 4, 1))
    );
    const run = start(request({ mode: 'history', withHistory: true }));
    await settle();
    expect(rows(run)).toEqual([1]);
    expect(state(run)).toBe('loading');

    answer(await reply(feature('now', 4, 1), feature('march', 3.4, 6000)));
    await settle();
    expect(rows(run)).toEqual([1, 2]);
    expect(state(run)).toBe('ready');
    expect(run.last().data[1].meta.custom.role).toBe('history');
    expect(run.isCompleted()).toBe(true);
  });

  it('is only a missing extra when it fails', async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes('limit=5000') ? Promise.reject(new TypeError('Failed to fetch')) : reply(feature('now', 4, 1))
    );
    const run = start(request({ mode: 'history', withHistory: true }));
    await outlastRetries();
    expect(rows(run)).toEqual([1]);
    expect(state(run)).toBe('failed');
    expect(run.last().errors).toBeUndefined();
  });

  it('is asked for once, not on every refresh', async () => {
    fetchMock.mockReturnValue(reply(feature('now', 4, 1)));
    const source = new DataSource({ jsonData: {} } as DataSourceInstanceSettings<QuakeSourceOptions>);
    for (let refresh = 0; refresh < 3; refresh++) {
      source.query(request({ mode: 'history', withHistory: true })).subscribe();
      await settle();
    }
    const asked = fetchMock.mock.calls.filter(([url]) => url.includes('limit=5000'));
    expect(asked).toHaveLength(1);
  });
});

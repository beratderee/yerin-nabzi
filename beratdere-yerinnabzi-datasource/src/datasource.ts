import { catchError, combineLatest, from as fromPromise, map, merge, Observable, of, startWith } from 'rxjs';
import {
  DataFrame,
  DataQueryRequest,
  DataQueryResponse,
  DataSourceApi,
  DataSourceInstanceSettings,
  LoadingState,
  QueryResultMetaNotice,
} from '@grafana/data';
import { buildHistoryUrl, EmscFeature, matchesQuery, MAX_ROWS, toQuake } from './lib/emsc';
import { toFrame } from './lib/frame';
import { LiveFeed } from './lib/liveFeed';
import {
  DEFAULT_API_URL,
  DEFAULT_QUERY,
  DEFAULT_SOCKET_URL,
  HistoryState,
  LinkState,
  Quake,
  QuakeQuery,
  QuakeSourceOptions,
} from './types';

const REPLAY_STEP_MS = 200;
const TIMEOUT_MS = 20_000;
/** EMSC now and then turns a request away and accepts the same one moments later. */
const RETRY_PAUSES_MS = [1500, 4000];

const HOUR_MS = 60 * 60 * 1000;
/** A year to learn from, and room for the weeks shown before an older earthquake. */
const HISTORY_MS = 400 * 24 * HOUR_MS;
const HISTORY_ROWS = 5000;
/** Below magnitude 3 the catalogue is not complete, so there is nothing reliable to learn. */
const HISTORY_MAGNITUDE = 3;
const HISTORY_KEPT_MS = 6 * HOUR_MS;

class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

export class DataSource extends DataSourceApi<QuakeQuery, QuakeSourceOptions> {
  private readonly apiUrl: string;
  private readonly feed: LiveFeed;
  private readonly histories = new Map<string, Promise<DataFrame>>();

  constructor(settings: DataSourceInstanceSettings<QuakeSourceOptions>) {
    super(settings);
    this.apiUrl = settings.jsonData.apiUrl?.trim() || DEFAULT_API_URL;
    this.feed = new LiveFeed(settings.jsonData.socketUrl?.trim() || DEFAULT_SOCKET_URL);
  }

  getDefaultQuery(): Partial<QuakeQuery> {
    return DEFAULT_QUERY;
  }

  query(request: DataQueryRequest<QuakeQuery>): Observable<DataQueryResponse> {
    const targets = request.targets.filter((target) => !target.hide).map((target) => ({ ...DEFAULT_QUERY, ...target }));
    if (targets.length === 0) {
      return of({ data: [] });
    }
    return merge(
      ...targets.map((target) => {
        const answer = this.run(target, request);
        return target.withHistory ? this.addHistory(answer, target, request.range.to.valueOf()) : answer;
      })
    );
  }

  /** The earthquakes themselves never wait for the history, and a failed history never hides them. */
  private addHistory(answer: Observable<DataQueryResponse>, query: QuakeQuery, to: number) {
    const loading: [HistoryState, DataFrame[]] = ['loading', []];
    const history = fromPromise(this.loadHistory(query, to)).pipe(
      map((frame): [HistoryState, DataFrame[]] => ['ready', [frame]]),
      catchError(() => of<[HistoryState, DataFrame[]]>(['failed', []])),
      startWith(loading)
    );
    return combineLatest([answer, history]).pipe(
      map(([response, [state, frames]]) =>
        response.errors ? response : { ...response, data: [...response.data.map(withState(state)), ...frames] }
      )
    );
  }

  /** The past year barely changes, so one answer serves every refresh for a few hours. */
  private loadHistory(query: QuakeQuery, to: number): Promise<DataFrame> {
    const key = `${query.area}-${Math.floor(to / HISTORY_KEPT_MS)}`;
    const known = this.histories.get(key);
    if (known) {
      return known;
    }
    const wanted = { ...query, minMagnitude: HISTORY_MAGNITUDE };
    const history = this.load(wanted, to - HISTORY_MS, to, HISTORY_ROWS).then((quakes) =>
      toFrame(query.refId, quakes, {
        mode: 'history',
        link: 'off',
        minMagnitude: HISTORY_MAGNITUDE,
        role: 'history',
      })
    );
    this.histories.clear();
    this.histories.set(key, history);
    history.catch(() => this.histories.delete(key));
    return history;
  }

  private run(query: QuakeQuery, request: DataQueryRequest<QuakeQuery>): Observable<DataQueryResponse> {
    const from = request.range.from.valueOf();
    const to = request.range.to.valueOf();
    if (query.mode === 'replay') {
      return this.replay(query, from, to);
    }
    // A range that ended in the past has nothing to wait for.
    const endsNow = String(request.rangeRaw?.to ?? request.range.raw.to) === 'now';
    return query.mode === 'live' && endsNow ? this.live(query, from, to) : this.history(query, from, to);
  }

  private history(query: QuakeQuery, from: number, to: number): Observable<DataQueryResponse> {
    return new Observable((subscriber) => {
      this.load(query, from, to)
        .then((quakes) => subscriber.next(respond(query, quakes, LoadingState.Done, 'off')))
        .catch((error) => subscriber.next(fail(query, error)))
        .finally(() => subscriber.complete());
    });
  }

  private live(query: QuakeQuery, from: number, to: number): Observable<DataQueryResponse> {
    return new Observable((subscriber) => {
      const quakes = new Map<string, Quake>();
      let link: LinkState = 'connecting';
      let loaded = false;

      const emit = () => {
        if (loaded) {
          subscriber.next(respond(query, [...quakes.values()], LoadingState.Streaming, link));
        }
      };

      const refill = async (end: number) => {
        const history = await this.load(query, from, end);
        history.forEach((quake) => {
          const known = quakes.get(quake.id);
          if (!known || known.updated <= quake.updated) {
            quakes.set(quake.id, quake);
          }
        });
        loaded = true;
        emit();
      };

      const subscription = this.feed.signals().subscribe((signal) => {
        if (signal.kind === 'link') {
          link = signal.connected ? 'connected' : 'connecting';
          if (signal.connected && loaded) {
            // Fetch what was missed while the link was down. A failure here leaves the old rows in place.
            refill(Date.now()).catch(() => undefined);
          }
          emit();
          return;
        }

        const quake = toQuake(signal.feature);
        if (!quake) {
          return;
        }
        // EMSC revises earthquakes: an update can move one out of the filter.
        if (signal.action !== 'delete' && quake.time >= from && matchesQuery(quake, query)) {
          quakes.set(quake.id, quake);
          emit();
        } else if (quakes.delete(quake.id)) {
          emit();
        }
      });

      refill(to).catch((error) => {
        subscriber.next(fail(query, error));
        subscriber.complete();
      });

      return () => subscription.unsubscribe();
    });
  }

  /** Plays the whole range back in a few seconds. Clearly marked, so it is never mistaken for live data. */
  private replay(query: QuakeQuery, from: number, to: number): Observable<DataQueryResponse> {
    return new Observable((subscriber) => {
      let timer: ReturnType<typeof setInterval> | undefined;
      let cancelled = false;

      this.load(query, from, to)
        .then((quakes) => {
          if (cancelled) {
            return;
          }
          const steps = Math.max(1, Math.round((query.replaySeconds * 1000) / REPLAY_STEP_MS));
          let step = 0;
          let shown = -1;
          const tick = () => {
            step++;
            const clock = from + ((to - from) * step) / steps;
            const visible = quakes.filter((quake) => quake.time <= clock);
            const done = step >= steps;
            if (visible.length !== shown || done) {
              shown = visible.length;
              subscriber.next(respond(query, visible, done ? LoadingState.Done : LoadingState.Streaming, 'off'));
            }
            if (done) {
              clearInterval(timer);
              subscriber.complete();
            }
          };
          timer = setInterval(tick, REPLAY_STEP_MS);
          tick();
        })
        .catch((error) => {
          subscriber.next(fail(query, error));
          subscriber.complete();
        });

      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    });
  }

  private async load(query: QuakeQuery, from: number, to: number, limit = MAX_ROWS): Promise<Quake[]> {
    const response = await fetchPatiently(buildHistoryUrl(this.apiUrl, query, from, to, limit));
    // EMSC answers 204 with no body when nothing matches.
    const body: { features?: EmscFeature[] } = response.status === 204 ? {} : await response.json();
    const features = body.features ?? [];
    return features.map(toQuake).filter((quake) => quake !== undefined);
  }

  async testDatasource() {
    try {
      const day = 24 * 60 * 60 * 1000;
      const query: QuakeQuery = { ...DEFAULT_QUERY, refId: 'test', area: 'world' };
      const quakes = await this.load(query, Date.now() - day, Date.now());
      return {
        status: 'success',
        message: `EMSC yanıt verdi. Son 24 saatte dünyada 3 ve üzeri ${quakes.length} deprem var.`,
      };
    } catch (error) {
      return { status: 'error', message: describeError(error) };
    }
  }
}

async function fetchPatiently(url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      // Not getBackendSrv: it adds Grafana headers, and EMSC's CORS policy refuses requests that carry them.
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) {
        throw new HttpError(response.status);
      }
      return response;
    } catch (error) {
      const pause = RETRY_PAUSES_MS[attempt];
      if (pause === undefined || !mayPass(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
}

/** A busy server may answer next time. A wrong query will not, and a timeout has already kept the user waiting. */
function mayPass(error: unknown): boolean {
  if (error instanceof HttpError) {
    return error.status === 429 || error.status >= 500;
  }
  // The browser reports a lost connection, and a refusal without CORS headers, as a TypeError.
  return error instanceof TypeError;
}

function withState(history: HistoryState) {
  return (frame: DataFrame): DataFrame => ({
    ...frame,
    meta: { ...frame.meta, custom: { ...frame.meta?.custom, history } },
  });
}

function respond(query: QuakeQuery, quakes: Quake[], state: LoadingState, link: LinkState): DataQueryResponse {
  const notices: QueryResultMetaNotice[] = [];
  if (link === 'connecting') {
    notices.push({ severity: 'warning', text: 'Canlı bağlantı kuruluyor. Yeni depremler gecikebilir.' });
  }
  if (quakes.length >= MAX_ROWS) {
    notices.push({ severity: 'info', text: `Yalnızca en yeni ${MAX_ROWS} deprem alındı. Büyüklük sınırını yükselt.` });
  }
  return {
    key: query.refId,
    state,
    data: [toFrame(query.refId, quakes, { mode: query.mode, link, minMagnitude: query.minMagnitude }, notices)],
  };
}

function fail(query: QuakeQuery, error: unknown): DataQueryResponse {
  return {
    key: query.refId,
    state: LoadingState.Error,
    data: [],
    errors: [{ refId: query.refId, message: describeError(error) }],
  };
}

function describeError(error: unknown): string {
  if (error instanceof HttpError) {
    return `EMSC isteği reddetti (HTTP ${error.status}).`;
  }
  return 'EMSC’ye ulaşılamadı. İnternet bağlantını ve veri kaynağındaki adresi kontrol et.';
}

import { lastValueFrom } from 'rxjs';
import { getBackendSrv, getDataSourceSrv } from '@grafana/runtime';
import { PlaceKey } from 'yerin-nabzi-shared';

const DATA_SOURCE_TYPE = 'beratdere-yerinnabzi-datasource';
const UNREACHABLE = 'Mail servisine ulaşılamıyor. Projeyi npm start ile açtığından emin ol.';

export interface Wishes {
  place: PlaceKey;
  minMagnitude: number;
  withinKm: number | null;
}

/** What the mail service knows about the signed-in user. */
export interface Account {
  email: string;
  /** Null while not subscribed. */
  wishes: Wishes | null;
  /** The practice inbox, if mails go there. */
  inboxUrl: string | null;
}

interface Failure {
  data?: { source?: string; message?: string };
}

/**
 * Talks to the mail service through Grafana, which adds the signed identity of the user.
 * The browser never sends an address, so nobody can subscribe someone else.
 */
async function ask(method: 'GET' | 'PUT' | 'DELETE' | 'POST', path: string, data?: Wishes): Promise<Account> {
  const [source] = getDataSourceSrv().getList({ type: DATA_SOURCE_TYPE });
  if (!source) {
    throw new Error('Deprem veri kaynağı bulunamadı.');
  }
  const url = `/api/datasources/proxy/uid/${source.uid}/haberci/${path}`;
  try {
    const answer = getBackendSrv().fetch<Account>({ method, url, data, showErrorAlert: false });
    return (await lastValueFrom(answer)).data;
  } catch (error) {
    const { data: reply } = error as Failure;
    throw new Error(reply?.source === 'haberci' && reply.message ? reply.message : UNREACHABLE);
  }
}

export const readAccount = () => ask('GET', 'subscription');
export const subscribe = (wishes: Wishes) => ask('PUT', 'subscription', wishes);
export const unsubscribe = () => ask('DELETE', 'subscription');
export const sendTrial = () => ask('POST', 'trial');

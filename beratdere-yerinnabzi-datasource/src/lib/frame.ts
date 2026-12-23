import { createDataFrame, DataFrame, FieldType, QueryResultMetaNotice } from '@grafana/data';
import { HistoryState, LinkState, Quake, QueryMode } from '../types';

export interface QuakeFrameMeta {
  mode: QueryMode;
  link: LinkState;
  minMagnitude: number;
  history?: HistoryState;
  /** Marks the added table, so panels do not count its rows as current earthquakes. */
  role?: 'history';
}

export function toFrame(
  refId: string,
  quakes: Quake[],
  custom: QuakeFrameMeta,
  notices: QueryResultMetaNotice[] = []
): DataFrame {
  const rows = [...quakes].sort((a, b) => a.time - b.time);
  const column = <K extends keyof Quake>(key: K) => rows.map((quake) => quake[key]);
  return createDataFrame({
    refId,
    name: custom.role === 'history' ? 'Son bir yıl' : 'Depremler',
    meta: { custom, notices, preferredVisualisationType: 'table' },
    fields: [
      { name: 'time', type: FieldType.time, values: column('time') },
      {
        name: 'mag',
        type: FieldType.number,
        values: column('magnitude'),
        config: { displayName: 'Büyüklük', decimals: 1 },
      },
      { name: 'region', type: FieldType.string, values: column('region'), config: { displayName: 'Bölge' } },
      { name: 'lat', type: FieldType.number, values: column('lat'), config: { displayName: 'Enlem' } },
      { name: 'lon', type: FieldType.number, values: column('lon'), config: { displayName: 'Boylam' } },
      {
        name: 'depth',
        type: FieldType.number,
        values: column('depth'),
        config: { displayName: 'Derinlik', unit: 'lengthkm' },
      },
      { name: 'agency', type: FieldType.string, values: column('agency'), config: { displayName: 'Kurum' } },
      { name: 'id', type: FieldType.string, values: column('id') },
    ],
  });
}

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { dateTime, FieldType, LoadingState, PanelProps, toDataFrame } from '@grafana/data';
import { Quake, SourceInfo } from 'yerin-nabzi-shared';
import { simulate } from '../model/simulate';
import { PanelOptions } from '../types';
import { NormalPanel } from './NormalPanel';

jest.mock('@grafana/runtime', () => {
  const { EventBusSrv } = jest.requireActual('@grafana/data');
  const bus = new EventBusSrv();
  return { getAppEvents: () => bus };
});

const NOW = Date.UTC(2026, 11, 23, 12, 0);
const DAY = 24 * 60 * 60 * 1000;

const quakeAt = (id: string, daysAgo: number, magnitude: number, lat = 38.9, lon = 43.7): Quake => ({
  id,
  time: NOW - daysAgo * DAY,
  magnitude,
  region: 'Van yakınları',
  lat,
  lon,
});

/** A quiet year in the west, then a strong earthquake in Van with aftershocks. */
const year = simulate(11, { days: 390, steady: 250, productivity: 0, growth: 1 }).map((event, i) =>
  quakeAt(`y${i}`, 400 - event.day, event.magnitude, 37 + (event.lat - 36) / 3, 27 + (event.lon - 26) / 3)
);
const main = quakeAt('main', 4, 5.7);
const aftershocks = Array.from({ length: 12 }, (_, i) => quakeAt(`a${i}`, 3.95 - i * 0.3, 3.1));
const history = [...year, main, ...aftershocks];

function frame(quakes: Quake[], custom: SourceInfo) {
  return toDataFrame({
    meta: { custom },
    fields: [
      { name: 'time', type: FieldType.time, values: quakes.map((quake) => quake.time) },
      { name: 'mag', type: FieldType.number, values: quakes.map((quake) => quake.magnitude) },
      { name: 'region', type: FieldType.string, values: quakes.map((quake) => quake.region) },
      { name: 'lat', type: FieldType.number, values: quakes.map((quake) => quake.lat) },
      { name: 'lon', type: FieldType.number, values: quakes.map((quake) => quake.lon) },
      { name: 'id', type: FieldType.string, values: quakes.map((quake) => quake.id) },
    ],
  });
}

function renderPanel(current: Quake[], past?: Quake[], state: SourceInfo['history'] = 'ready') {
  const series = [frame(current, { mode: 'history', history: state })];
  if (past) {
    series.push(frame(past, { role: 'history' }));
  }
  const props = {
    options: { radiusKm: 100, seriousFrom: 5, developer: 'Berat Dere', term: 'Güz 2026' },
    data: { series, state: LoadingState.Done },
    width: 1200,
    height: 680,
    timeZone: 'utc',
    timeRange: { from: dateTime(NOW), to: dateTime(NOW), raw: { from: '', to: '' } },
  } as unknown as PanelProps<PanelOptions>;
  render(<NormalPanel {...props} />);
  act(() => jest.runOnlyPendingTimers());
}

class FakeResizeObserver {
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(globalThis, { ResizeObserver: FakeResizeObserver });
});
afterEach(() => jest.useRealTimers());

const answer = () => screen.getByRole('status').textContent;

describe('NormalPanel', () => {
  it('shows the developer name and says what it is not', () => {
    renderPanel([main], history);
    expect(screen.getByText('Geliştiren: Berat Dere, Güz 2026')).toBeInTheDocument();
    expect(screen.getByText(/Deprem öngörüsü değildir/)).toBeInTheDocument();
  });

  it('recognises an aftershock and names the earthquake that started it', () => {
    renderPanel([main, ...aftershocks], history);
    expect(answer()).toContain('Büyük olasılıkla artçı.');
    expect(answer()).toContain('19.12.2026 12:00 tarihli 5,7 depremiyle başlayan diziye');
    expect(answer()).toContain('Son 7 günde 100 km içinde 13 deprem oldu.');
    expect(screen.getByTestId('cat')).toBeInTheDocument();
  });

  it('calls a first strong earthquake rare and points to the official sources', () => {
    renderPanel([main], history);
    expect(answer()).toContain('Burası için seyrek.');
    expect(answer()).toContain('Önceki bir yılda burada bu büyüklükte deprem olmamış.');
    // What came after it is not counted: nobody knew it then.
    expect(answer()).toContain('Son 7 günde 100 km içinde 1 deprem oldu.');
    expect(answer()).toContain('AFAD ve Kandilli');
    expect(screen.queryByTestId('cat')).not.toBeInTheDocument();
  });

  it('follows a click on another dot, and lets go of it on the second click', () => {
    renderPanel([main, ...aftershocks], history);
    const dots = () => screen.getAllByRole('img')[0].querySelectorAll('g[style*="pointer"]');
    fireEvent.click(dots()[0]);
    expect(answer()).toContain('Van yakınları, 5,7');
    fireEvent.click(dots()[0]);
    expect(answer()).toContain('Van yakınları, 3,1');
  });

  it('learns the choice that was made before it scrolled into view', () => {
    renderPanel([main, ...aftershocks], history);
    fireEvent.click(screen.getAllByRole('img')[0].querySelector('g[style*="pointer"]')!);
    renderPanel([main, ...aftershocks], history);
    const [, late] = screen.getAllByRole('status');
    expect(late).toHaveTextContent('Van yakınları, 5,7');
  });

  it.each<[string, Quake[] | undefined, SourceInfo['history'], string]>([
    ['is still loading', undefined, 'loading', 'öğreniyorum'],
    ['could not be loaded', undefined, 'failed', 'alınamadı'],
    ['was not asked for', undefined, undefined, 'seçeneğini aç'],
    ['is too short', aftershocks, 'ready', 'yeterli geçmiş yok'],
  ])('says so when the history %s', (_, past, state, text) => {
    renderPanel([main], past, state);
    expect(answer()).toContain(text);
  });

  it('does not judge earthquakes it has not learned about', () => {
    renderPanel([quakeAt('small', 0, 2.4)], history);
    expect(answer()).toContain('3’ün altındaki depremler için yorum yapmıyorum');
  });
});

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { dateTime, FieldType, LoadingState, PanelProps, toDataFrame } from '@grafana/data';
import { PanelOptions } from '../types';
import { LightMapPanel } from './LightMapPanel';

jest.mock('@grafana/runtime', () => {
  const { EventBusSrv } = jest.requireActual('@grafana/data');
  const bus = new EventBusSrv();
  return { getAppEvents: () => bus };
});

const now = Date.UTC(2026, 11, 23, 12, 0);
const options: PanelOptions = {
  place: 'campus',
  seriousFrom: 5,
  developer: 'Berat Dere',
  term: 'Güz 2026',
  note: 'Resmi uyarı değildir.',
};

function panel(magnitudes: number[], state = LoadingState.Done) {
  const rows = <T,>(value: (i: number) => T) => magnitudes.map((_, i) => value(i));
  const series = [
    toDataFrame({
      fields: [
        { name: 'time', type: FieldType.time, values: rows((i) => now - i * 3_600_000) },
        { name: 'mag', type: FieldType.number, values: magnitudes },
        { name: 'region', type: FieldType.string, values: rows((i) => `Bölge ${i + 1}`) },
        { name: 'lat', type: FieldType.number, values: rows((i) => 38.95 - i) },
        { name: 'lon', type: FieldType.number, values: rows((i) => 26.2 + i) },
      ],
    }),
  ];
  const props = {
    options,
    data: { series, state },
    width: 1280,
    height: 760,
    timeZone: 'utc',
    timeRange: { from: dateTime(now), to: dateTime(now), raw: { from: '', to: '' } },
  } as unknown as PanelProps<PanelOptions>;
  return <LightMapPanel {...props} />;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => jest.useRealTimers());

describe('LightMapPanel', () => {
  it('always shows the developer name, even without data', () => {
    render(panel([]));
    expect(screen.getByText('Geliştiren: Berat Dere, Güz 2026')).toBeInTheDocument();
    expect(screen.getByText('Bu zaman aralığında deprem yok.')).toBeInTheDocument();
  });

  it('counts the seconds while the wave travels and then shows the arrival time', () => {
    render(panel([4.3]));
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('dalga kampüse gidiyor')).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(30_000));
    expect(screen.getByText('97 saniye')).toBeInTheDocument();
    expect(screen.getByText('kampüse yaklaşık varış')).toBeInTheDocument();
  });

  it('plays the wave again on request', () => {
    render(panel([4.3]));
    act(() => jest.advanceTimersByTime(30_000));
    fireEvent.click(screen.getByRole('button', { name: 'Dalgayı oynat' }));
    act(() => jest.advanceTimersByTime(500));
    expect(screen.getByText('dalga kampüse gidiyor')).toBeInTheDocument();
  });

  it('shares the chosen earthquake with the other panels', () => {
    render(
      <>
        {panel([4.3, 2.8])}
        {panel([4.3, 2.8])}
      </>
    );
    fireEvent.click(screen.getAllByRole('button', { name: /Bölge 2/ })[0]);
    expect(screen.getAllByText('2,8')).toHaveLength(2);
  });

  it('points to the official sources for a serious earthquake', () => {
    render(panel([5.2]));
    expect(screen.getByText(/AFAD ve Kandilli/)).toBeInTheDocument();
  });
});

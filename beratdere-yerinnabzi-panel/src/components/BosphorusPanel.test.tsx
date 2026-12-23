import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { dateTime, FieldType, LoadingState, PanelProps, toDataFrame } from '@grafana/data';
import { SourceInfo } from 'yerin-nabzi-shared';
import { PanelOptions } from '../types';
import { BosphorusPanel } from './BosphorusPanel';

jest.mock('@grafana/runtime', () => {
  const { EventBusSrv } = jest.requireActual('@grafana/data');
  const bus = new EventBusSrv();
  return { getAppEvents: () => bus };
});

const now = Date.UTC(2026, 11, 23, 12, 0);

const options: PanelOptions = {
  developer: 'Berat Dere',
  term: 'Güz 2026',
  place: 'campus',
  days: 10,
  showMascot: true,
  seriousFrom: 5,
  note: 'Örnek veri',
};

function renderPanel(magnitudes: number[], custom?: SourceInfo, state = LoadingState.Done, newest = now) {
  const series = [
    toDataFrame({
      meta: { custom },
      fields: [
        { name: 'time', type: FieldType.time, values: magnitudes.map((_, i) => newest - i * 60 * 60 * 1000) },
        { name: 'mag', type: FieldType.number, values: magnitudes },
        { name: 'region', type: FieldType.string, values: magnitudes.map((_, i) => `Bölge ${i + 1}`) },
        { name: 'lat', type: FieldType.number, values: magnitudes.map(() => 38.95) },
        { name: 'lon', type: FieldType.number, values: magnitudes.map(() => 26.2) },
      ],
    }),
  ];
  const props = {
    options,
    data: { series, state },
    width: 1280,
    height: 800,
    timeZone: 'utc',
    timeRange: { from: dateTime(now), to: dateTime(now), raw: { from: '', to: '' } },
  } as unknown as PanelProps<PanelOptions>;
  return render(<BosphorusPanel {...props} />);
}

describe('BosphorusPanel', () => {
  it('always shows the developer name, even without data', () => {
    renderPanel([]);
    expect(screen.getByText('Geliştiren: Berat Dere, Güz 2026')).toBeInTheDocument();
    expect(screen.getByText('Bu zaman aralığında deprem yok.')).toBeInTheDocument();
  });

  it('shows the newest earthquake and lets the user pick another one', () => {
    renderPanel([4.3, 2.8]);
    expect(screen.getByText('4,3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Bölge 2/ }));
    expect(screen.getByText('2,8')).toBeInTheDocument();
  });

  it('goes back to the newest earthquake when the chosen peak is clicked again', () => {
    renderPanel([4.3, 2.8]);
    fireEvent.click(screen.getByRole('button', { name: /Bölge 2/ }));
    fireEvent.click(screen.getByRole('button', { name: /Bölge 2/ }));
    expect(screen.getByText('4,3')).toBeInTheDocument();
  });

  it.each<[string, SourceInfo, LoadingState]>([
    ['Canlı', { mode: 'live', link: 'connected' }, LoadingState.Streaming],
    ['Bağlanıyor', { mode: 'live', link: 'connecting' }, LoadingState.Streaming],
    ['Tekrar oynatılıyor', { mode: 'replay', link: 'off' }, LoadingState.Streaming],
    ['Tekrar bitti', { mode: 'replay', link: 'off' }, LoadingState.Done],
  ])('says "%s"', (label, info, state) => {
    renderPanel([4.3], info, state);
    expect(screen.getByRole('status')).toHaveTextContent(label);
  });

  it('claims nothing about live data for other sources', () => {
    renderPanel([4.3]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows a live earthquake that is newer than the time range', () => {
    renderPanel([4.6], { mode: 'live', link: 'connected', minMagnitude: 3 }, LoadingState.Streaming, now + 60_000);
    expect(screen.getByText('4,6')).toBeInTheDocument();
    expect(screen.getByText('Son 10 günde 3,0 ve üzeri 1 deprem, en büyüğü 4,6.')).toBeInTheDocument();
  });

  it('does not call a failed query "no earthquakes"', () => {
    renderPanel([], undefined, LoadingState.Error);
    expect(screen.getByText(/Depremler alınamadı/)).toBeInTheDocument();
  });

  it('hides the cat for a serious earthquake', () => {
    renderPanel([5.2]);
    expect(screen.queryByTestId('mascot')).not.toBeInTheDocument();
    expect(screen.getByText(/AFAD ve Kandilli/)).toBeInTheDocument();
  });
});

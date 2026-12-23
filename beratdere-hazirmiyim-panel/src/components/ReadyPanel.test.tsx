import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { dateTime, FieldType, LoadingState, PanelProps, toDataFrame } from '@grafana/data';
import { SourceInfo } from 'yerin-nabzi-shared';
import { PanelOptions } from '../types';
import { ReadyPanel } from './ReadyPanel';

const saved = new Map<string, string>();

jest.mock('@grafana/runtime', () => {
  const { EventBusSrv } = jest.requireActual('@grafana/data');
  const bus = new EventBusSrv();
  const storage = {
    getItem: async (key: string) => saved.get(key) ?? null,
    setItem: async (key: string, value: string) => void saved.set(key, value),
  };
  return { getAppEvents: () => bus, usePluginUserStorage: () => storage };
});

const now = Date.UTC(2026, 11, 23, 12, 0);
const HOUR = 60 * 60 * 1000;

async function renderPanel(quakes: Array<{ mag: number; hoursAgo: number }> = [], custom?: SourceInfo) {
  const series = [
    toDataFrame({
      meta: { custom },
      fields: [
        { name: 'time', type: FieldType.time, values: quakes.map((quake) => now - quake.hoursAgo * HOUR) },
        { name: 'mag', type: FieldType.number, values: quakes.map((quake) => quake.mag) },
        { name: 'region', type: FieldType.string, values: quakes.map(() => 'Van yakınları') },
        { name: 'lat', type: FieldType.number, values: quakes.map(() => 38.5) },
        { name: 'lon', type: FieldType.number, values: quakes.map(() => 43.4) },
      ],
    }),
  ];
  const props = {
    options: { seriousFrom: 5, developer: 'Berat Dere', term: 'Güz 2026' },
    data: { series, state: LoadingState.Done },
    width: 1200,
    height: 680,
    timeZone: 'utc',
    timeRange: { from: dateTime(now), to: dateTime(now), raw: { from: '', to: '' } },
  } as unknown as PanelProps<PanelOptions>;
  const view = render(<ReadyPanel {...props} />);
  await act(async () => undefined);
  return view;
}

const openTab = () => screen.getByRole('tab', { selected: true }).textContent;

beforeEach(() => saved.clear());

describe('ReadyPanel', () => {
  it('shows the developer name and names its source', async () => {
    await renderPanel();
    expect(screen.getByText('Geliştiren: Berat Dere, Güz 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'AFAD, afet çantası' })).toHaveAttribute(
      'href',
      expect.stringContaining('https://www.afad.gov.tr/')
    );
  });

  it('counts what is packed and remembers it', async () => {
    const view = await renderPanel();
    expect(screen.getByText('Çantan henüz boş. Suyla başla.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Yedek pil'));
    fireEvent.click(screen.getByLabelText('Kâğıt ve kalem'));
    expect(screen.getByText('Çantan 12’de 2 hazır.')).toBeInTheDocument();

    view.unmount();
    await renderPanel();
    expect(screen.getByLabelText('Yedek pil')).toBeChecked();
    fireEvent.click(screen.getByLabelText('Yedek pil'));
    expect(screen.getByText('Çantan 12’de 1 hazır.')).toBeInTheDocument();
  });

  it('starts empty when the saved list is broken', async () => {
    saved.set('checklist', '{oops');
    await renderPanel();
    expect(screen.getByText('Çantan henüz boş. Suyla başla.')).toBeInTheDocument();
  });

  it('stays on "Öncesi" in calm times', async () => {
    await renderPanel([
      { mag: 3.2, hoursAgo: 1 },
      { mag: 5.7, hoursAgo: 72 },
    ]);
    expect(openTab()).toBe('Öncesi');
    expect(screen.getByTestId('cat')).toBeInTheDocument();
  });

  it('opens "Sonrası" after a strong earthquake, even if smaller ones followed', async () => {
    await renderPanel([
      { mag: 3.2, hoursAgo: 1 },
      { mag: 5.7, hoursAgo: 3 },
    ]);
    expect(openTab()).toBe('Sonrası');
    expect(screen.queryByTestId('cat')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Van yakınları, 5,7');
  });

  it('reacts in a replay at the moment the earthquake is played', async () => {
    await renderPanel([{ mag: 5.7, hoursAgo: 72 }], { mode: 'replay' });
    expect(openTab()).toBe('Sonrası');
  });

  it('lets the user read the other sections anyway', async () => {
    await renderPanel([{ mag: 5.7, hoursAgo: 3 }]);
    fireEvent.keyDown(screen.getByRole('tab', { selected: true }), { key: 'ArrowLeft' });
    expect(openTab()).toBe('Deprem anı');
    expect(screen.getByText('Tutun')).toBeInTheDocument();
  });
});

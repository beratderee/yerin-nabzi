import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { of, throwError } from 'rxjs';
import { PanelProps } from '@grafana/data';
import { config } from '@grafana/runtime';
import { PanelOptions } from '../types';
import { NotifyPanel } from './NotifyPanel';

const fetchMock = jest.fn();
const user = { isSignedIn: true };

jest.mock('@grafana/runtime', () => ({
  config: { appSubUrl: '', bootData: {} },
  getBackendSrv: () => ({ fetch: fetchMock }),
  getDataSourceSrv: () => ({ getList: () => [{ uid: 'emsc' }] }),
}));

const wishes = { place: 'campus', minMagnitude: 4, withinKm: 300 };
const account = (patch: object = {}) =>
  of({ data: { email: 'ayse@example.com', wishes: null, inboxUrl: 'http://localhost:8025', ...patch } });

async function renderPanel() {
  const props = { options: { developer: 'Berat Dere', term: 'Güz 2026' }, width: 1200, height: 530 };
  render(<NotifyPanel {...(props as unknown as PanelProps<PanelOptions>)} />);
  await act(async () => undefined);
}

const click = (name: string) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));
const lastRequest = () => fetchMock.mock.calls.at(-1)[0];

beforeEach(() => {
  fetchMock.mockReset();
  user.isSignedIn = true;
  Object.assign(config.bootData, { user });
});

describe('NotifyPanel', () => {
  it('sends visitors to Grafana’s own sign-in and asks the service nothing', async () => {
    user.isSignedIn = false;
    await renderPanel();
    expect(screen.getByRole('link', { name: 'Giriş yap' })).toHaveAttribute('href', '/login?redirectTo=%2F');
    expect(screen.getByRole('link', { name: 'Hesap aç' })).toHaveAttribute('href', '/signup');
    expect(screen.getByText('Geliştiren: Berat Dere, Güz 2026')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('subscribes with the chosen wishes and never sends an address', async () => {
    fetchMock.mockReturnValueOnce(account());
    await renderPanel();
    fireEvent.click(screen.getByLabelText('3'));
    fireEvent.click(screen.getByLabelText('İzmir'));
    fireEvent.click(screen.getByLabelText('Fark etmez'));

    const chosen = { place: 'izmir', minMagnitude: 3, withinKm: null };
    fetchMock.mockReturnValueOnce(account({ wishes: chosen }));
    await click('Haber ver');
    expect(lastRequest()).toMatchObject({
      method: 'PUT',
      url: '/api/datasources/proxy/uid/emsc/haberci/subscription',
      data: chosen,
    });
    expect(screen.getByRole('status')).toHaveTextContent('Kaydın tamam.');
    expect(screen.getByRole('link', { name: 'Deneme gelen kutusunu aç' })).toHaveAttribute(
      'href',
      'http://localhost:8025'
    );
  });

  it('shows saved wishes, and offers to save only after a change', async () => {
    fetchMock.mockReturnValueOnce(account({ wishes: { ...wishes, minMagnitude: 5 } }));
    await renderPanel();
    expect(screen.getByLabelText('5')).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Değişikliği kaydet' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('100 km'));
    expect(screen.getByRole('button', { name: 'Değişikliği kaydet' })).toBeInTheDocument();
  });

  it('sends a trial and unsubscribes', async () => {
    fetchMock.mockReturnValueOnce(account({ wishes }));
    await renderPanel();
    fetchMock.mockReturnValueOnce(account({ wishes }));
    await click('Deneme maili gönder');
    expect(lastRequest()).toMatchObject({ method: 'POST', url: expect.stringMatching(/\/haberci\/trial$/) });
    expect(screen.getByRole('status')).toHaveTextContent('Deneme maili gitti.');

    fetchMock.mockReturnValueOnce(account());
    await click('Abonelikten çık');
    expect(lastRequest()).toMatchObject({ method: 'DELETE' });
    expect(screen.getByRole('button', { name: 'Haber ver' })).toBeInTheDocument();
  });

  it.each([
    [
      'the service’s own words',
      { source: 'haberci', message: 'Son 30 günde seçimine uyan deprem yok.' },
      'uyan deprem yok',
    ],
    ['a plain hint when it cannot be reached', { message: 'Bad Gateway' }, 'Mail servisine ulaşılamıyor'],
  ])('explains a failure with %s', async (_, data, text) => {
    fetchMock.mockReturnValueOnce(account({ wishes }));
    await renderPanel();
    fetchMock.mockReturnValueOnce(throwError(() => ({ status: 502, data })));
    await click('Deneme maili gönder');
    expect(screen.getByRole('status')).toHaveTextContent(text);
  });
});

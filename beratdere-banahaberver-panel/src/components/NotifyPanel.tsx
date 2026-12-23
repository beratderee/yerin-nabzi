import React, { useEffect, useState } from 'react';
import { PanelProps } from '@grafana/data';
import { config } from '@grafana/runtime';
import { css, cx } from '@emotion/css';
import { useStyles2 } from '@grafana/ui';
import { PLACE_OPTIONS } from 'yerin-nabzi-shared';
import '@fontsource/sora/400.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/800.css';
import { Account, readAccount, sendTrial, subscribe, unsubscribe, Wishes } from '../lib/haberci';
import { PanelOptions } from '../types';
import { Choice } from './Choice';
import { COLORS } from './colors';
import { Envelope } from './Envelope';

type Props = PanelProps<PanelOptions>;

const FIRST_WISHES: Wishes = { place: 'campus', minMagnitude: 4, withinKm: 300 };
const MAGNITUDES = [3, 4, 5].map((value) => ({ value, label: String(value) }));
const DISTANCES = [
  { value: 100, label: '100 km' },
  { value: 300, label: '300 km' },
  { value: null, label: 'Fark etmez' },
];

const sameWishes = (a: Wishes, b: Wishes | null) =>
  b !== null && a.place === b.place && a.minMagnitude === b.minMagnitude && a.withinKm === b.withinKm;

/** Back to this page after signing in. */
function signInUrl(): string {
  const here = window.location.pathname + window.location.search;
  return `${config.appSubUrl}/login?redirectTo=${encodeURIComponent(here)}`;
}

export function NotifyPanel({ options, width, height }: Props) {
  const styles = useStyles2(getStyles);
  const signedIn = config.bootData.user.isSignedIn;
  const [account, setAccount] = useState<Account>();
  const [wishes, setWishes] = useState(FIRST_WISHES);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!signedIn) {
      return undefined;
    }
    let gone = false;
    readAccount()
      .then((found) => {
        if (!gone) {
          setAccount(found);
          setWishes(found.wishes ?? FIRST_WISHES);
        }
      })
      .catch((error: Error) => !gone && setNotice(error.message));
    return () => {
      gone = true;
    };
  }, [signedIn]);

  const run = async (action: () => Promise<Account>, done: string) => {
    setBusy(true);
    setNotice('Bir saniye…');
    try {
      setAccount(await action());
      setNotice(done);
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const change = (patch: Partial<Wishes>) => setWishes({ ...wishes, ...patch });
  const subscribed = Boolean(account?.wishes);
  const narrow = width < 760;

  return (
    <div className={styles.root} style={{ width, height }}>
      <div className={cx(styles.body, narrow && styles.bodyNarrow)}>
        <div className={styles.main}>
          <h2 className={styles.title}>Bana haber ver</h2>

          {!signedIn && (
            <>
              <p className={styles.lead}>Seçtiğin büyüklükte bir deprem olunca sana mail atayım. Önce giriş yap.</p>
              <div className={styles.actions}>
                <a className={styles.primary} href={signInUrl()} target="_self">
                  Giriş yap
                </a>
                <a className={styles.secondary} href={`${config.appSubUrl}/signup`} target="_self">
                  Hesap aç
                </a>
              </div>
            </>
          )}

          {account && (
            <form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                run(() => subscribe(wishes), subscribed ? 'Kaydettim.' : 'Kaydın tamam. Hoş geldin maili yolda.');
              }}
            >
              <p className={styles.lead}>
                {subscribed ? 'Mail gelen adres: ' : 'Mail gelecek adres: '}
                <strong>{account.email}</strong>
              </p>
              <Choice
                label="En az kaç büyüklüğünde?"
                options={MAGNITUDES}
                value={wishes.minMagnitude}
                onChange={(minMagnitude) => change({ minMagnitude })}
              />
              <Choice
                label="Neresi için?"
                options={PLACE_OPTIONS}
                value={wishes.place}
                onChange={(place) => change({ place })}
              />
              <Choice
                label="En fazla ne kadar uzakta?"
                options={DISTANCES}
                value={wishes.withinKm}
                onChange={(withinKm) => change({ withinKm })}
              />
              <div className={styles.actions}>
                {!(subscribed && sameWishes(wishes, account.wishes)) && (
                  <button type="submit" className={styles.primary} disabled={busy}>
                    {subscribed ? 'Değişikliği kaydet' : 'Haber ver'}
                  </button>
                )}
                {subscribed && (
                  <>
                    <button
                      type="button"
                      className={styles.secondary}
                      disabled={busy}
                      onClick={() => run(sendTrial, 'Deneme maili gitti.')}
                    >
                      Deneme maili gönder
                    </button>
                    <button
                      type="button"
                      className={styles.link}
                      disabled={busy}
                      onClick={() => run(unsubscribe, 'Çıktın. Artık mail gelmeyecek.')}
                    >
                      Abonelikten çık
                    </button>
                  </>
                )}
              </div>
            </form>
          )}

          <p className={styles.notice} role="status">
            {notice}{' '}
            {subscribed && account?.inboxUrl && (
              <a href={account.inboxUrl} target="_blank" rel="noreferrer">
                Deneme gelen kutusunu aç
              </a>
            )}
          </p>
        </div>
        <Envelope
          open={subscribed}
          magnitude={wishes.minMagnitude}
          className={cx(styles.envelope, narrow && styles.envelopeNarrow)}
        />
      </div>
      <div className={styles.footer}>
        <strong>
          Geliştiren: {options.developer}, {options.term}
        </strong>
        <span>Resmi uyarı değildir. Mail, depremden birkaç dakika sonra gelir.</span>
      </div>
    </div>
  );
}

const getStyles = () => {
  const button = {
    display: 'inline-block',
    padding: '11px 20px',
    border: `2px solid ${COLORS.ink}`,
    borderRadius: 8,
    fontFamily: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    lineHeight: 1.25,
    cursor: 'pointer',
    '&:focus-visible': { outline: '3px solid #FFFFFF', outlineOffset: 2 },
    '&:disabled': { opacity: 0.55, cursor: 'default' },
  };
  return {
    root: css({
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      backgroundColor: COLORS.sky,
      color: COLORS.ink,
      fontFamily: 'Sora, sans-serif',
      lineHeight: 1.45,
      '& p': { margin: 0 },
    }),
    body: css({ flex: 1, minHeight: 0, display: 'flex', gap: 32, padding: '24px 28px 0', overflowY: 'auto' }),
    bodyNarrow: css({ flexDirection: 'column', gap: 8, padding: '18px 18px 0' }),
    main: css({ flex: '1 1 0', minWidth: 0 }),
    title: css({
      margin: 0,
      color: 'inherit',
      fontFamily: 'inherit',
      fontSize: 36,
      fontWeight: 800,
      lineHeight: 1.1,
      letterSpacing: '-0.03em',
    }),
    lead: css({ paddingTop: 12, fontSize: 17, textWrap: 'pretty' }),
    form: css({ display: 'flex', flexDirection: 'column', gap: 14 }),
    actions: css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 14 }),
    primary: css({
      ...button,
      backgroundColor: COLORS.ink,
      color: COLORS.paper,
      '&:hover': { color: COLORS.paper, backgroundColor: '#43205A' },
    }),
    secondary: css({
      ...button,
      background: 'none',
      color: COLORS.ink,
      '&:hover': { color: COLORS.ink, backgroundColor: 'rgba(42, 15, 58, 0.12)' },
    }),
    link: css({
      ...button,
      padding: '11px 6px',
      borderColor: 'transparent',
      background: 'none',
      color: COLORS.ink,
      textDecoration: 'underline',
    }),
    notice: css({
      minHeight: 24,
      margin: '14px 0 16px !important',
      fontSize: 16,
      fontWeight: 600,
      '& a': { color: 'inherit', textDecoration: 'underline' },
    }),
    envelope: css({ flex: '0 1 38%', minWidth: 0, minHeight: 0, alignSelf: 'flex-end', height: '100%' }),
    envelopeNarrow: css({ flex: 'none', alignSelf: 'center', width: '100%', height: 200 }),
    footer: css({
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: '4px 24px',
      padding: '14px 28px',
      backgroundColor: COLORS.shore,
      color: COLORS.paper,
      fontSize: 13,
    }),
  };
};

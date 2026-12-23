import React, { useMemo } from 'react';
import { LoadingState, PanelProps } from '@grafana/data';
import { css, cx } from '@emotion/css';
import { useStyles2 } from '@grafana/ui';
import {
  emptyMessage,
  formatMagnitude,
  formatMoment,
  readHistory,
  readQuakes,
  SERIOUS_MESSAGE,
  SourceInfo,
  useSelectedQuake,
} from 'yerin-nabzi-shared';
import '@fontsource/sora/400.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/800.css';
import { Lessons, NEAR_KM } from '../lib/rhythm';
import { useRhythm } from '../lib/useRhythm';
import { judge, nearby, percent } from '../lib/verdict';
import { MIN_MAGNITUDE, WINDOW_DAYS } from '../model/hawkes';
import { PanelOptions } from '../types';
import { COLORS } from './colors';
import { YearOfDots } from './YearOfDots';

type Props = PanelProps<PanelOptions>;

function waitingMessage(history: SourceInfo['history'], hasHistory: boolean): string {
  if (history === 'failed') {
    return 'Geçmiş depremler alınamadı, bu yüzden karşılaştıramıyorum.';
  }
  if (history === 'loading' || hasHistory) {
    return 'Son bir yılın depremlerinden öğreniyorum.';
  }
  return 'Karşılaştırmak için geçmiş gerekiyor. Sorguda “Son bir yılı da getir” seçeneğini aç.';
}

export function NormalPanel({ options, data, width, height, timeRange, timeZone }: Props) {
  const styles = useStyles2(getStyles);
  const [selectedId, select] = useSelectedQuake();
  const rangeEnd = timeRange.to.valueOf();

  const { quakes, source, end } = useMemo(
    () => readQuakes(data.series, data.state, rangeEnd),
    [data.series, data.state, rangeEnd]
  );
  const history = useMemo(() => readHistory(data.series), [data.series]);
  const learned = useRhythm(history, quakes, end);
  const selectable = useMemo(() => new Set(quakes.map((quake) => quake.id)), [quakes]);

  const quake = quakes.find((item) => item.id === selectedId) ?? quakes[0];
  const judged = learned?.rhythm?.judged;
  const active = quake && judged?.find((item) => item.quake.id === quake.id);
  const near = useMemo(
    () => (active && judged ? nearby(judged, active.quake, options.radiusKm) : []),
    [active, judged, options.radiusKm]
  );
  const verdict =
    active && judged
      ? judge(active, near, judged[0].quake.time, options.radiusKm, (time) => formatMoment(time, timeZone))
      : undefined;

  const narrow = width < 760;
  const padding = narrow ? 18 : 28;
  const serious = quake !== undefined && quake.magnitude >= options.seriousFrom;

  const lessons = learned?.rhythm && <WhatItLearned lessons={learned.rhythm.lessons} className={styles.lessons} />;

  let message = '';
  if (!quake) {
    message = emptyMessage(data.state === LoadingState.Streaming ? LoadingState.Done : data.state);
  } else if (quake.magnitude < MIN_MAGNITUDE) {
    message = '3’ün altındaki depremler için yorum yapmıyorum, çünkü kayıtlar eksik.';
  } else if (learned && !learned.rhythm) {
    message = 'Öğrenmek için yeterli geçmiş yok. En az 90 gün ve 100 deprem gerekiyor.';
  } else if (!verdict) {
    message = waitingMessage(source.history, history.length > 0);
  }

  return (
    <div className={styles.root} style={{ width, height }}>
      <div className={styles.body}>
        <div className={styles.top} style={{ padding: `${padding - 4}px ${padding}px 0` }}>
          <div className={styles.answer} role="status">
            <h2 className={styles.title}>Bu normal mi?</h2>
            {quake && (
              <p className={styles.quake}>
                {quake.region}, {formatMagnitude(quake.magnitude)}, {formatMoment(quake.time, timeZone)}
              </p>
            )}
            {verdict ? (
              <>
                <p className={cx(styles.headline, narrow && styles.headlineNarrow)}>{verdict.headline}</p>
                {verdict.reasons.map((reason) => (
                  <p key={reason} className={styles.reason}>
                    {reason}
                  </p>
                ))}
              </>
            ) : (
              <p className={styles.message}>{message}</p>
            )}
            {serious && <p className={styles.serious}>{SERIOUS_MESSAGE}</p>}
          </div>
          {!narrow && lessons}
        </div>

        {active && (
          <div className={styles.year} style={{ padding: `0 ${padding}px` }}>
            <YearOfDots
              near={near}
              active={active}
              width={width - padding * 2}
              timeZone={timeZone}
              showCat={!serious}
              selectable={selectable}
              onSelect={select}
            />
            <div className={styles.legend}>
              <span>Her nokta bir deprem, her sütun bir hafta.</span>
              <Key color={COLORS.own} label="Bağımsız" />
              <Key color={COLORS.triggered} label="Tetiklenmiş" />
              <span>Parlak noktalar aynı diziden.</span>
            </div>
          </div>
        )}
        {narrow && <div style={{ padding: `4px ${padding}px ${padding}px` }}>{lessons}</div>}
      </div>

      <div className={styles.footer} style={{ padding: `14px ${padding}px` }}>
        <strong>
          Geliştiren: {options.developer}, {options.term}
        </strong>
        <span>Yapay zekâ tahminidir, yanılabilir. Deprem öngörüsü değildir.</span>
      </div>
    </div>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <span>
      <svg width="12" height="12" aria-hidden style={{ marginRight: 6, verticalAlign: '-1px' }}>
        <circle cx="6" cy="6" r="6" fill={color} />
      </svg>
      {label}
    </span>
  );
}

function WhatItLearned({ lessons, className }: { lessons: Lessons; className: string }) {
  return (
    <div className={className}>
      <h3>Model ne öğrendi?</h3>
      <p>
        {lessons.count.toLocaleString('tr-TR')} depremin {percent(lessons.triggered)} kadarı tetiklenmiş, gerisi
        bağımsız.
      </p>
      <p>
        5 büyüklüğünde bir deprem {WINDOW_DAYS} gün içinde ortalama {formatMagnitude(lessons.childrenOfFive)} deprem
        tetikliyor.
      </p>
      <p>
        Tetiklenenlerin {percent(lessons.near)} kadarı {NEAR_KM} km’den yakında oluyor.
      </p>
    </div>
  );
}

const getStyles = () => ({
  root: css({
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    backgroundColor: COLORS.night,
    color: COLORS.paper,
    fontFamily: 'Sora, sans-serif',
    lineHeight: 1.45,
    '& p': { margin: 0 },
    '& h2, & h3': { margin: 0, color: 'inherit', fontFamily: 'inherit' },
  }),
  // Scrolls when the panel is small, so the name below always stays in view.
  body: css({
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    overflowX: 'hidden',
    overflowY: 'auto',
  }),
  top: css({ display: 'flex', flexWrap: 'wrap', gap: '20px 48px', flex: 'none' }),
  answer: css({ flex: '1 1 420px', minWidth: 0 }),
  title: css({ fontSize: 24, fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.02em' }),
  quake: css({ fontSize: 15, fontWeight: 600, color: COLORS.soft }),
  headline: css({
    padding: '10px 0 12px',
    color: COLORS.own,
    fontSize: 60,
    fontWeight: 800,
    lineHeight: 1.08,
    letterSpacing: '-0.035em',
    textWrap: 'balance',
  }),
  headlineNarrow: css({ fontSize: 36 }),
  reason: css({ fontSize: 18, textWrap: 'pretty' }),
  message: css({ padding: '14px 0', fontSize: 20, fontWeight: 600, maxWidth: 560 }),
  serious: css({ marginTop: '10px !important', fontSize: 17, fontWeight: 600, color: COLORS.triggered }),
  lessons: css({
    flex: '0 1 280px',
    fontSize: 15,
    '& h3': { marginBottom: 8, fontSize: 17, fontWeight: 600 },
    '& p + p': { marginTop: 8 },
  }),
  year: css({ flex: '1 0 auto', display: 'flex', flexDirection: 'column' }),
  legend: css({ display: 'flex', flexWrap: 'wrap', gap: '4px 20px', padding: '10px 0 14px', fontSize: 14 }),
  footer: css({
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: '4px 24px',
    backgroundColor: COLORS.shore,
    fontSize: 13,
  }),
});

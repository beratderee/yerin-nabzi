import React, { KeyboardEvent, useId, useMemo, useRef, useState } from 'react';
import { PanelProps } from '@grafana/data';
import { css, cx } from '@emotion/css';
import { useStyles2 } from '@grafana/ui';
import {
  formatMagnitude,
  formatMoment,
  Quake,
  readQuakes,
  SERIOUS_MESSAGE,
  useSelectedQuake,
} from 'yerin-nabzi-shared';
import '@fontsource/sora/400.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/800.css';
import { BAG, SOURCES } from '../lib/guide';
import { useChecklist } from '../lib/useChecklist';
import { PanelOptions } from '../types';
import { COLORS } from './colors';
import { Scene } from './Scene';
import { After, Before, During } from './Sections';

type Props = PanelProps<PanelOptions>;
type Tab = 'before' | 'during' | 'after';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'before', label: 'Öncesi' },
  { id: 'during', label: 'Deprem anı' },
  { id: 'after', label: 'Sonrası' },
];
const DAY_MS = 24 * 60 * 60 * 1000;

/** The earthquake this panel should react to: the chosen one, or else a strong one from the last day. */
function findSerious(quakes: Quake[], selectedId: string | undefined, now: number, from: number): Quake | undefined {
  const selected = quakes.find((quake) => quake.id === selectedId);
  if (selected) {
    return selected.magnitude >= from ? selected : undefined;
  }
  return quakes.find((quake) => quake.magnitude >= from && now - quake.time <= DAY_MS);
}

function bagText(packed: number): string {
  if (packed === 0) {
    return 'Çantan henüz boş. Suyla başla.';
  }
  return packed === BAG.length ? 'Çantan hazır.' : `Çantan ${BAG.length}’de ${packed} hazır.`;
}

export function ReadyPanel({ options, data, width, height, timeRange, timeZone }: Props) {
  const styles = useStyles2(getStyles);
  const id = useId();
  const [done, toggle] = useChecklist();
  const [selectedId] = useSelectedQuake();
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  const rangeEnd = timeRange.to.valueOf();
  const { quakes, source, end } = useMemo(
    () => readQuakes(data.series, data.state, rangeEnd),
    [data.series, data.state, rangeEnd]
  );
  // In a replay, "now" is the moment being played, not the end of the range.
  const now = source.mode === 'replay' ? (quakes[0]?.time ?? end) : end;
  const serious = findSerious(quakes, selectedId, now, options.seriousFrom);

  // The user's own choice of tab holds until the situation changes.
  const situation = serious?.id ?? 'calm';
  const [choice, setChoice] = useState<{ tab: Tab; situation: string }>();
  const tab = choice?.situation === situation ? choice.tab : serious ? 'after' : 'before';
  const open = (next: Tab) => setChoice({ tab: next, situation });

  const onArrow = (event: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (move) {
      const index = TABS.findIndex((item) => item.id === tab);
      const next = TABS[(index + move + TABS.length) % TABS.length].id;
      open(next);
      tabRefs.current[next]?.focus();
    }
  };

  const packed = BAG.filter((task) => done.has(task.id)).length;
  const narrow = width < 760;

  return (
    <div className={cx(styles.root, narrow && styles.rootNarrow)} style={{ width, height }}>
      <div className={cx(styles.side, narrow && styles.sideNarrow)}>
        <div className={styles.intro}>
          <h2 className={styles.title}>Hazır mıyım?</h2>
          {serious ? (
            <p className={styles.status} role="status">
              {serious.region}, {formatMagnitude(serious.magnitude)}
              <br />
              {formatMoment(serious.time, timeZone)}
              <br />
              {SERIOUS_MESSAGE}
            </p>
          ) : (
            <p className={styles.status} role="status">
              {bagText(packed)}
            </p>
          )}
        </div>
        <Scene filled={packed / BAG.length} showCat={!serious} className={styles.scene} />
        <div className={styles.credits}>
          Geliştiren: {options.developer}, {options.term}
        </div>
      </div>

      <div className={cx(styles.main, narrow && styles.mainNarrow)}>
        <div role="tablist" aria-label="Deprem rehberi" className={styles.tabs}>
          {TABS.map((item) => (
            <button
              key={item.id}
              ref={(element) => {
                tabRefs.current[item.id] = element;
              }}
              type="button"
              role="tab"
              id={`${id}-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`${id}-content`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => open(item.id)}
              onKeyDown={onArrow}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`${id}-content`} aria-labelledby={`${id}-${tab}`} className={styles.content}>
          {tab === 'before' && <Before done={done} onToggle={toggle} />}
          {tab === 'during' && <During />}
          {tab === 'after' && <After />}
        </div>
        <div className={styles.sources}>
          Kaynak:{' '}
          {SOURCES.map((source, i) => (
            <React.Fragment key={source.url}>
              {i > 0 && ' ve '}
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.label}
              </a>
            </React.Fragment>
          ))}
          . Kısaltılmıştır.
        </div>
      </div>
    </div>
  );
}

const getStyles = () => ({
  root: css({
    display: 'flex',
    overflow: 'hidden',
    backgroundColor: COLORS.page,
    // Grafana's dark theme would paint empty checkboxes black.
    colorScheme: 'light',
    color: COLORS.ink,
    fontFamily: 'Sora, sans-serif',
    lineHeight: 1.4,
  }),
  rootNarrow: css({ flexDirection: 'column', overflowY: 'auto' }),
  side: css({
    flex: '0 0 34%',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    backgroundColor: COLORS.sky,
  }),
  sideNarrow: css({ flex: 'none', height: 330 }),
  intro: css({ padding: '28px 28px 0' }),
  title: css({
    margin: 0,
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 36,
    fontWeight: 800,
    lineHeight: 1.1,
    letterSpacing: '-0.03em',
  }),
  status: css({ margin: '12px 0 0', fontSize: 17, fontWeight: 600 }),
  scene: css({ display: 'block', flex: '1 1 0', minHeight: 0, width: '100%', padding: '16px 20px 0' }),
  credits: css({
    padding: '16px 28px',
    backgroundColor: COLORS.shore,
    color: COLORS.paper,
    fontSize: 13,
    fontWeight: 600,
  }),
  main: css({
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    padding: '24px 32px 16px',
  }),
  mainNarrow: css({ flex: 'none', padding: '18px 18px 16px', '& [role="tab"]': { fontSize: 17 } }),
  tabs: css({
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 28px',
    marginBottom: 20,
    '& button': {
      padding: '4px 0',
      border: 0,
      borderBottom: '4px solid transparent',
      background: 'none',
      color: '#6B4A5C',
      fontFamily: 'inherit',
      fontSize: 21,
      fontWeight: 600,
      cursor: 'pointer',
    },
    '& button:hover': { color: COLORS.ink },
    '& button[aria-selected="true"]': { borderBottomColor: COLORS.accent, color: COLORS.ink },
    '& button:focus-visible': { outline: `3px solid ${COLORS.ink}`, outlineOffset: 3 },
  }),
  content: css({ flex: 1, minHeight: 0, overflowY: 'auto' }),
  sources: css({
    marginTop: 12,
    fontSize: 13,
    '& a': { color: 'inherit', textDecoration: 'underline' },
  }),
});

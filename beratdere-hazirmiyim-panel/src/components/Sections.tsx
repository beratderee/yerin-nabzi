import React from 'react';
import { css } from '@emotion/css';
import { useStyles2 } from '@grafana/ui';
import { AFTER, BAG, DURING, HOLD, HOME, Task, TRAPPED } from '../lib/guide';
import { COLORS } from './colors';

interface ChecklistProps {
  title: string;
  hint: string;
  tasks: Task[];
  done: ReadonlySet<string>;
  onToggle: (id: string) => void;
}

function Checklist({ title, hint, tasks, done, onToggle }: ChecklistProps) {
  const styles = useStyles2(getStyles);
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.heading}>{title}</legend>
      <div className={styles.columns}>
        {tasks.map((task) => (
          <label key={task.id} className={styles.task}>
            <input type="checkbox" checked={done.has(task.id)} onChange={() => onToggle(task.id)} />
            <span>{task.text}</span>
          </label>
        ))}
      </div>
      <p className={styles.hint}>{hint}</p>
    </fieldset>
  );
}

export function Before({ done, onToggle }: Pick<ChecklistProps, 'done' | 'onToggle'>) {
  return (
    <>
      <Checklist
        title="Çantanı hazırla"
        hint="Bebek, yaşlı, engelli ve evcil hayvan için gerekenleri de ekle. Yiyecek ve suyu düzenli kontrol et."
        tasks={BAG}
        done={done}
        onToggle={onToggle}
      />
      <Checklist
        title="Evini hazırla"
        hint="Aile planını altı ayda bir gözden geçir."
        tasks={HOME}
        done={done}
        onToggle={onToggle}
      />
    </>
  );
}

export function During() {
  const styles = useStyles2(getStyles);
  return (
    <>
      <ol className={styles.hold}>
        {HOLD.map(({ word, text }) => (
          <li key={word}>
            <strong>{word}</strong>
            {text}
          </li>
        ))}
      </ol>
      <div className={styles.cases}>
        {DURING.map(({ title, items }) => (
          <section key={title}>
            <h3 className={styles.heading}>{title}</h3>
            <ul className={styles.list}>
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export function After() {
  const styles = useStyles2(getStyles);
  return (
    <>
      <ol className={styles.steps}>
        {AFTER.map((step, i) => (
          <li key={step}>
            <span className={styles.number}>{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <p className={styles.trapped}>{TRAPPED}</p>
    </>
  );
}

const plain = { margin: 0, padding: 0, listStyle: 'none' };
const grid = (min: number) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` });

const getStyles = () => ({
  fieldset: css({ margin: '0 0 22px', padding: 0, border: 0, minWidth: 0 }),
  heading: css({
    margin: '0 0 6px',
    padding: 0,
    border: 0,
    fontFamily: 'inherit',
    fontSize: 19,
    fontWeight: 600,
    color: 'inherit',
  }),
  columns: css({ ...grid(250), columnGap: 28 }),
  task: css({
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 34,
    margin: 0,
    fontSize: 15,
    lineHeight: 1.3,
    cursor: 'pointer',
    '& input': { flex: 'none', width: 20, height: 20, margin: 0, accentColor: COLORS.bag, cursor: 'pointer' },
    '& input:focus-visible': { outline: `3px solid ${COLORS.ink}`, outlineOffset: 2 },
  }),
  hint: css({ margin: '6px 0 0', fontSize: 14 }),
  hold: css({
    ...plain,
    ...grid(170),
    gap: '14px 28px',
    marginBottom: 30,
    '& li': { fontSize: 18, lineHeight: 1.4 },
    '& strong': {
      display: 'block',
      color: COLORS.accent,
      fontSize: 64,
      fontWeight: 800,
      lineHeight: 1.35,
      letterSpacing: '-0.03em',
    },
  }),
  cases: css({ ...grid(200), gap: '18px 28px' }),
  list: css({ ...plain, fontSize: 17, lineHeight: 1.4, '& li': { padding: '5px 0' } }),
  steps: css({
    ...plain,
    ...grid(280),
    gap: '32px 32px',
    '& li': { display: 'flex', gap: 16, fontSize: 20, lineHeight: 1.4 },
  }),
  number: css({
    flex: 'none',
    width: '0.8em',
    color: COLORS.accent,
    fontSize: 56,
    fontWeight: 800,
    lineHeight: 1,
  }),
  trapped: css({ margin: '36px 0 0', fontSize: 18, fontWeight: 600, lineHeight: 1.45 }),
});

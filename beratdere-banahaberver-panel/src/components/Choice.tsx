import React, { useId } from 'react';
import { css } from '@emotion/css';
import { COLORS } from './colors';

interface Props<T> {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

/** Real radio buttons, drawn as a row of pills. */
export function Choice<T extends string | number | null>({ label, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className={root}>
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.label}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const root = css({
  margin: 0,
  padding: 0,
  border: 0,
  '& legend': { margin: '0 0 6px', padding: 0, border: 0, color: 'inherit', fontSize: 15, fontWeight: 600 },
  '& > div': { display: 'flex', flexWrap: 'wrap', gap: 6 },
  '& label': { position: 'relative', cursor: 'pointer' },
  '& input': { position: 'absolute', inset: 0, margin: 0, opacity: 0, cursor: 'pointer' },
  '& span': {
    display: 'block',
    padding: '8px 14px',
    border: `2px solid ${COLORS.ink}`,
    borderRadius: 20,
    fontSize: 15,
    fontWeight: 600,
    lineHeight: 1.25,
  },
  '& label:hover span': { backgroundColor: 'rgba(42, 15, 58, 0.12)' },
  '& input:checked + span': { backgroundColor: COLORS.ink, color: COLORS.paper },
  '& input:focus-visible + span': { outline: '3px solid #FFFFFF', outlineOffset: 2 },
});

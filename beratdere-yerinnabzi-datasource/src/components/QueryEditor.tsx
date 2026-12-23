import React from 'react';
import { QueryEditorProps, SelectableValue } from '@grafana/data';
import { Combobox, InlineField, InlineSwitch, Input, RadioButtonGroup, Stack } from '@grafana/ui';
import { DataSource } from '../datasource';
import { AREAS } from '../lib/emsc';
import { AreaKey, DEFAULT_QUERY, QuakeQuery, QuakeSourceOptions, QueryMode } from '../types';

type Props = QueryEditorProps<DataSource, QuakeQuery, QuakeSourceOptions>;

const MODES: Array<SelectableValue<QueryMode>> = [
  { value: 'live', label: 'Canlı', description: 'Geçmiş ve WebSocket ile gelen yeni depremler' },
  { value: 'history', label: 'Geçmiş', description: 'Yalnızca seçili zaman aralığı' },
  { value: 'replay', label: 'Tekrar oynat', description: 'Seçili aralığı saniyeler içinde oynatır' },
];
const AREA_OPTIONS = (Object.keys(AREAS) as AreaKey[]).map((value) => ({ value, label: AREAS[value].label }));

export function QueryEditor({ query: saved, onChange, onRunQuery }: Props) {
  const query = { ...DEFAULT_QUERY, ...saved };
  const update = (patch: Partial<QuakeQuery>) => {
    onChange({ ...query, ...patch });
    onRunQuery();
  };
  const updateNumber = (key: 'minMagnitude' | 'replaySeconds', min: number, max: number) => {
    return (event: React.FocusEvent<HTMLInputElement>) => {
      const value = event.target.valueAsNumber;
      if (Number.isFinite(value)) {
        update({ [key]: Math.min(max, Math.max(min, value)) });
      }
    };
  };

  return (
    <Stack gap={1} wrap="wrap">
      <InlineField label="Akış">
        <RadioButtonGroup options={MODES} value={query.mode} onChange={(mode) => update({ mode })} />
      </InlineField>
      <InlineField label="Bölge">
        <Combobox
          id={`area-${query.refId}`}
          options={AREA_OPTIONS}
          value={query.area}
          width={24}
          onChange={(option) => update({ area: option.value })}
        />
      </InlineField>
      <InlineField label="En küçük büyüklük" htmlFor={`magnitude-${query.refId}`}>
        <Input
          id={`magnitude-${query.refId}`}
          key={`magnitude-${query.minMagnitude}`}
          type="number"
          min={0}
          max={9}
          step={0.1}
          width={10}
          defaultValue={query.minMagnitude}
          onBlur={updateNumber('minMagnitude', 0, 9)}
        />
      </InlineField>
      <InlineField
        label="Son bir yılı da getir"
        tooltip="“Bu normal mi?” paneli neyin olağan olduğunu bu geçmişten öğrenir."
        htmlFor={`history-${query.refId}`}
      >
        <InlineSwitch
          id={`history-${query.refId}`}
          value={query.withHistory}
          onChange={(event) => update({ withHistory: event.currentTarget.checked })}
        />
      </InlineField>
      {query.mode === 'replay' && (
        <InlineField label="Süre (saniye)" htmlFor={`replay-${query.refId}`}>
          <Input
            id={`replay-${query.refId}`}
            key={`replay-${query.replaySeconds}`}
            type="number"
            min={5}
            max={300}
            width={10}
            defaultValue={query.replaySeconds}
            onBlur={updateNumber('replaySeconds', 5, 300)}
          />
        </InlineField>
      )}
    </Stack>
  );
}

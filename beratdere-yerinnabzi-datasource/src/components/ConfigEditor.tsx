import React, { ChangeEvent } from 'react';
import { DataSourcePluginOptionsEditorProps } from '@grafana/data';
import { InlineField, Input } from '@grafana/ui';
import { DEFAULT_API_URL, DEFAULT_SOCKET_URL, QuakeSourceOptions } from '../types';

export function ConfigEditor({ options, onOptionsChange }: DataSourcePluginOptionsEditorProps<QuakeSourceOptions>) {
  const update = (key: keyof QuakeSourceOptions) => (event: ChangeEvent<HTMLInputElement>) =>
    onOptionsChange({ ...options, jsonData: { ...options.jsonData, [key]: event.target.value } });

  return (
    <>
      <p>
        Depremler EMSC’den gelir (CC BY 4.0). Anahtar veya şifre gerekmez. Boş bırakılan adres için varsayılan
        kullanılır.
      </p>
      <InlineField label="Geçmiş adresi" labelWidth={20} htmlFor="config-api-url">
        <Input
          id="config-api-url"
          width={60}
          value={options.jsonData.apiUrl ?? ''}
          placeholder={DEFAULT_API_URL}
          onChange={update('apiUrl')}
        />
      </InlineField>
      <InlineField label="Canlı akış adresi" labelWidth={20} htmlFor="config-socket-url">
        <Input
          id="config-socket-url"
          width={60}
          value={options.jsonData.socketUrl ?? ''}
          placeholder={DEFAULT_SOCKET_URL}
          onChange={update('socketUrl')}
        />
      </InlineField>
      <InlineField
        label="Mail servisi adresi"
        labelWidth={20}
        htmlFor="config-mail-url"
        tooltip="“Bana haber ver” paneli için. Boşsa panel mail gönderemez."
      >
        <Input
          id="config-mail-url"
          width={60}
          value={options.jsonData.mailUrl ?? ''}
          placeholder="http://haberci:4000"
          onChange={update('mailUrl')}
        />
      </InlineField>
    </>
  );
}

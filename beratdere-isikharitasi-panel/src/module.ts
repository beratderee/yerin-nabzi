import { PanelPlugin } from '@grafana/data';
import { PLACE_OPTIONS } from 'yerin-nabzi-shared';
import { LightMapPanel } from './components/LightMapPanel';
import { PanelOptions } from './types';

export const plugin = new PanelPlugin<PanelOptions>(LightMapPanel).setPanelOptions((builder) =>
  builder
    .addSelect({
      path: 'place',
      name: 'Şehir',
      description: 'Dalganın varış süresi buraya göre hesaplanır.',
      defaultValue: 'campus',
      settings: { options: PLACE_OPTIONS },
    })
    .addNumberInput({
      path: 'seriousFrom',
      name: 'Resmi kaynak uyarısı sınırı',
      description: 'Bu büyüklükten itibaren AFAD ve Kandilli’ye yönlendirir.',
      defaultValue: 5,
      settings: { min: 3, max: 9, step: 0.1 },
    })
    .addTextInput({ path: 'developer', name: 'Geliştiren', defaultValue: 'Berat Dere' })
    .addTextInput({ path: 'term', name: 'Dönem', defaultValue: 'Güz 2026' })
    .addTextInput({ path: 'note', name: 'Alt not', defaultValue: 'Resmi uyarı değildir.' })
);

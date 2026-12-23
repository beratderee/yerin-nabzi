import { PanelPlugin } from '@grafana/data';
import { NormalPanel } from './components/NormalPanel';
import { PanelOptions } from './types';

export const plugin = new PanelPlugin<PanelOptions>(NormalPanel).setPanelOptions((builder) =>
  builder
    .addSliderInput({
      path: 'radiusKm',
      name: 'Yakın sayılan mesafe (km)',
      description: 'Bu mesafedeki depremler aynı yer sayılır.',
      defaultValue: 100,
      settings: { min: 25, max: 300, step: 25 },
    })
    .addNumberInput({
      path: 'seriousFrom',
      name: 'Resmi kaynak uyarısı',
      description: 'Bu büyüklükten itibaren AFAD ve Kandilli’ye yönlendirir.',
      defaultValue: 5,
      settings: { min: 3, max: 9, step: 0.1 },
    })
    .addTextInput({ path: 'developer', name: 'Geliştiren', defaultValue: 'Berat Dere' })
    .addTextInput({ path: 'term', name: 'Dönem', defaultValue: 'Güz 2026' })
);

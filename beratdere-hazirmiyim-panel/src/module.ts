import { PanelPlugin } from '@grafana/data';
import { ReadyPanel } from './components/ReadyPanel';
import { PanelOptions } from './types';

export const plugin = new PanelPlugin<PanelOptions>(ReadyPanel).setPanelOptions((builder) =>
  builder
    .addNumberInput({
      path: 'seriousFrom',
      name: 'Sonrası bölümünü açan büyüklük',
      description: 'Son 24 saatte bu büyüklükte bir deprem varsa “Sonrası” kendiliğinden açılır.',
      defaultValue: 5,
      settings: { min: 3, max: 9, step: 0.1 },
    })
    .addTextInput({ path: 'developer', name: 'Geliştiren', defaultValue: 'Berat Dere' })
    .addTextInput({ path: 'term', name: 'Dönem', defaultValue: 'Güz 2026' })
);

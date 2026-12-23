import { PanelPlugin } from '@grafana/data';
import { NotifyPanel } from './components/NotifyPanel';
import { PanelOptions } from './types';

export const plugin = new PanelPlugin<PanelOptions>(NotifyPanel).setPanelOptions((builder) =>
  builder
    .addTextInput({ path: 'developer', name: 'Geliştiren', defaultValue: 'Berat Dere' })
    .addTextInput({ path: 'term', name: 'Dönem', defaultValue: 'Güz 2026' })
);

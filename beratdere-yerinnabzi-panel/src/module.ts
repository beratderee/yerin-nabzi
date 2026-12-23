import { PanelPlugin } from '@grafana/data';
import { PLACE_OPTIONS } from 'yerin-nabzi-shared';
import { BosphorusPanel } from './components/BosphorusPanel';
import { PanelOptions } from './types';

export const plugin = new PanelPlugin<PanelOptions>(BosphorusPanel).setPanelOptions((builder) =>
  builder
    .addSelect({
      path: 'place',
      name: 'Şehir',
      description: 'Dalganın varış süresi buraya göre hesaplanır.',
      defaultValue: 'campus',
      settings: { options: PLACE_OPTIONS },
    })
    .addSliderInput({
      path: 'days',
      name: 'Gün sayısı',
      description: 'Suda kaç günün çizileceği.',
      defaultValue: 10,
      settings: { min: 3, max: 14, step: 1 },
    })
    .addBooleanSwitch({ path: 'showMascot', name: 'Kedi ve çay', defaultValue: true })
    .addNumberInput({
      path: 'seriousFrom',
      name: 'Sade görünüm sınırı',
      description: 'Bu büyüklükten itibaren kedi ve çay gizlenir.',
      defaultValue: 5,
      settings: { min: 3, max: 9, step: 0.1 },
    })
    .addTextInput({ path: 'developer', name: 'Geliştiren', defaultValue: 'Berat Dere' })
    .addTextInput({ path: 'term', name: 'Dönem', defaultValue: 'Güz 2026' })
    .addTextInput({ path: 'note', name: 'Alt not', defaultValue: 'Öğrenci projesidir, resmi uyarı değildir.' })
);

// Shortened from two AFAD pages, read on 23.12.2026. Do not add advice that is not in them.
export const SOURCES = [
  {
    label: 'AFAD, deprem önlemleri',
    url: 'https://www.afad.gov.tr/deprem-oncesi-ani-ve-sonrasi-alabileceginiz-onlemleri-biliyor-musunuz',
  },
  { label: 'AFAD, afet çantası', url: 'https://www.afad.gov.tr/afet-ve-acil-durum-cantasi-nasil-hazirlanmali' },
];

export interface Task {
  /** Saved with the user's progress, so it must not change. */
  id: string;
  text: string;
}

export const BAG: Task[] = [
  { id: 'water', text: 'Herkese yetecek içme suyu' },
  { id: 'food', text: 'Konserve, kuru meyve gibi dayanıklı gıda' },
  { id: 'first-aid', text: 'İlk yardım çantası' },
  { id: 'light', text: 'El feneri ve pilli radyo' },
  { id: 'batteries', text: 'Yedek pil' },
  { id: 'tools', text: 'Düdük, çakı, küçük makas' },
  { id: 'blanket', text: 'Battaniye veya uyku tulumu' },
  { id: 'clothes', text: 'Yedek giysi ve yağmurluk' },
  { id: 'soap', text: 'Sabun ve dezenfektan' },
  { id: 'hygiene', text: 'Islak mendil, tuvalet kâğıdı, ped' },
  { id: 'papers', text: 'Kimlik, tapu, sigorta fotokopileri' },
  { id: 'pen', text: 'Kâğıt ve kalem' },
];

export const HOME: Task[] = [
  { id: 'fix-furniture', text: 'Dolap ve rafları duvara sabitle' },
  { id: 'move-bed', text: 'Yatağı camdan ve ağır dolaptan uzaklaştır' },
  { id: 'clear-exit', text: 'Çıkış yolunu boş bırak' },
  { id: 'meeting-place', text: 'Ailece buluşma yeri belirle' },
  { id: 'contact', text: 'Bölge dışından bir irtibat kişisi seç' },
  { id: 'insurance', text: 'Deprem sigortasını yaptır' },
];

export const HOLD = [
  { word: 'Çök', text: 'Güvenli bir yerde diz üstü çök.' },
  { word: 'Kapan', text: 'Başını ve enseni koru.' },
  { word: 'Tutun', text: 'Sabit bir yere tutun, sarsıntı geçene kadar bekle.' },
];

export const DURING = [
  {
    title: 'Yapma',
    items: [
      'Merdivene ve çıkışa koşma',
      'Balkona çıkma, pencereden atlama',
      'Asansöre binme',
      'Kibrit ve çakmak yakma, elektrik düğmesine dokunma',
    ],
  },
  {
    title: 'Dışarıdaysan',
    items: ['Binadan, ağaçtan ve elektrik direğinden uzaklaş', 'Yamaç altında durma', 'Deniz kıyısından uzaklaş'],
  },
  {
    title: 'Araçtaysan',
    items: [
      'Yer güvenliyse yolu kapatmadan sağa çek, araçta bekle',
      'Köprüde, ağaç veya direk yanındaysan aracı bırak, açık alana git',
    ],
  },
];

export const AFTER = [
  'Önce kendi güvenliğinden emin ol, sonra çevrendekilere bak.',
  'Gaz kokusu varsa vanayı kapat, camları ve kapıları aç, hemen çık.',
  'Elektrik, gaz ve su vanalarını kapat.',
  'Çantanı al, toplanma alanına git.',
  'Yolları acil yardım araçlarına boş bırak.',
  'Artçılar sürer. Hasarlı binaya girme.',
];

export const TRAPPED =
  'Enkaz altındaysan gücünü koru. Boruya veya zemine vurarak yerini belli et, ekipleri duyunca seslen.';

import { distanceKm } from 'yerin-nabzi-shared/src/geo';

const NEARBY_KM = 90;

const CITIES: Array<[name: string, lat: number, lon: number]> = [
  ['Adana', 37.0, 35.32],
  ['Adıyaman', 37.76, 38.28],
  ['Afyonkarahisar', 38.76, 30.54],
  ['Ağrı', 39.72, 43.05],
  ['Ankara', 39.93, 32.86],
  ['Antalya', 36.89, 30.71],
  ['Artvin', 41.18, 41.82],
  ['Aydın', 37.85, 27.85],
  ['Balıkesir', 39.65, 27.88],
  ['Bingöl', 38.88, 40.5],
  ['Bitlis', 38.4, 42.11],
  ['Bolu', 40.73, 31.61],
  ['Burdur', 37.72, 30.29],
  ['Bursa', 40.19, 29.06],
  ['Çanakkale', 40.15, 26.41],
  ['Çankırı', 40.6, 33.62],
  ['Çorum', 40.55, 34.95],
  ['Denizli', 37.77, 29.09],
  ['Diyarbakır', 37.91, 40.24],
  ['Düzce', 40.84, 31.16],
  ['Edirne', 41.68, 26.56],
  ['Elazığ', 38.68, 39.22],
  ['Erzincan', 39.75, 39.49],
  ['Erzurum', 39.9, 41.27],
  ['Eskişehir', 39.78, 30.52],
  ['Gaziantep', 37.07, 37.38],
  ['Hakkari', 37.57, 43.74],
  ['Hatay', 36.2, 36.16],
  ['Iğdır', 39.92, 44.04],
  ['İstanbul', 41.01, 28.98],
  ['İzmir', 38.42, 27.14],
  ['Kahramanmaraş', 37.58, 36.93],
  ['Kars', 40.6, 43.1],
  ['Kastamonu', 41.39, 33.78],
  ['Kayseri', 38.73, 35.48],
  ['Kocaeli', 40.77, 29.94],
  ['Konya', 37.87, 32.48],
  ['Kütahya', 39.42, 29.98],
  ['Malatya', 38.35, 38.31],
  ['Manisa', 38.61, 27.43],
  ['Mersin', 36.8, 34.63],
  ['Muğla', 37.22, 28.36],
  ['Muş', 38.73, 41.49],
  ['Niğde', 37.97, 34.68],
  ['Ordu', 40.98, 37.88],
  ['Osmaniye', 37.07, 36.25],
  ['Samsun', 41.29, 36.33],
  ['Siirt', 37.93, 41.94],
  ['Sivas', 39.75, 37.02],
  ['Şanlıurfa', 37.16, 38.79],
  ['Şırnak', 37.52, 42.46],
  ['Tekirdağ', 40.98, 27.51],
  ['Tokat', 40.31, 36.55],
  ['Trabzon', 41.0, 39.72],
  ['Tunceli', 39.11, 39.55],
  ['Uşak', 38.68, 29.41],
  ['Van', 38.49, 43.38],
  ['Yalova', 40.65, 29.27],
  ['Yozgat', 39.82, 34.81],
];

/** EMSC sends Flynn-Engdahl region names in English capitals. */
const REGIONS: Record<string, string> = {
  'AEGEAN SEA': 'Ege Denizi',
  ARMENIA: 'Ermenistan',
  'BLACK SEA': 'Karadeniz',
  'CENTRAL TURKEY': 'Orta Türkiye',
  'CRETE, GREECE': 'Girit',
  'CYPRUS REGION': 'Kıbrıs çevresi',
  'DODECANESE IS.-TURKEY BORDER REG': 'On İki Ada çevresi',
  'DODECANESE ISLANDS, GREECE': 'On İki Ada',
  'EASTERN MEDITERRANEAN SEA': 'Doğu Akdeniz',
  'EASTERN TURKEY': 'Doğu Türkiye',
  "GEORGIA (SAK'ART'VELO)": 'Gürcistan',
  IRAQ: 'Irak',
  'NEAR THE COAST OF SYRIA': 'Suriye kıyısı',
  'NEAR THE COAST OF WESTERN TURKEY': 'Türkiye’nin batı kıyısı',
  SYRIA: 'Suriye',
  'TURKEY-IRAN BORDER REGION': 'Türkiye-İran sınırı',
  'TURKEY-IRAN-IRAQ BORDER REGION': 'Türkiye-İran-Irak sınırı',
  'TURKEY-IRAQ BORDER REGION': 'Türkiye-Irak sınırı',
  'TURKEY-SYRIA BORDER REGION': 'Türkiye-Suriye sınırı',
  'TURKEY-SYRIA-IRAQ BORDER REGION': 'Türkiye-Suriye-Irak sınırı',
  'WESTERN TURKEY': 'Batı Türkiye',
};

function titleCase(name: string): string {
  return name.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
}

export function describePlace(regionName: string, lat: number, lon: number): string {
  if (regionName.includes('TURKEY')) {
    const nearest = CITIES.map(([name, cityLat, cityLon]) => ({
      name,
      km: distanceKm(lat, lon, cityLat, cityLon),
    })).sort((a, b) => a.km - b.km)[0];
    if (nearest.km <= NEARBY_KM) {
      return `${nearest.name} yakınları`;
    }
  }
  return REGIONS[regionName] ?? (titleCase(regionName) || 'Bilinmeyen bölge');
}

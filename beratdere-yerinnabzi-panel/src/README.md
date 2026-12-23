# Yerin Nabzı

Depremleri Boğaz manzarasında gösteren bir Grafana panel eklentisi.
MIS 233 Advanced Web Development final projesi. **Geliştiren: Berat Dere, Güz 2026**

## Panel nasıl okunur?

- **Güneş:** Seçili depremin büyüklüğü. Seçim yoksa en yeni deprem.
- **Su:** Her çizgi bir gün, en öndeki bugün. Soldan sağa 00.00'dan 24.00'e. Her tepe bir deprem, yüksekliği büyüklüğü.
- **Dalga süresi:** Uzaklık / 3,5 km/sn (tipik S dalgası hızı) ile yaklaşık hesaplanır. Ölçüm değildir.
- **Tıklama:** Bir tepeye tıklayınca o deprem seçilir. Aynı tepeye yeniden tıklayınca en yeni depreme dönülür.
- **Kedi ve çay:** Çay, büyüklüğe göre dalgalanır. 5 ve üzeri depremlerde ikisi de gizlenir.

## Çalıştırma

Adımlar bir üst klasördeki README'de.

## Veri

Panel; `time`, `mag`, `region`, `lat` ve `lon` sütunları olan her Grafana sorgusuyla çalışır.
Yerin Nabzı Deprem Verisi kaynağıyla kullanılınca başlığın yanında Canlı, Bağlanıyor veya Tekrar oynatılıyor yazar.

## Ayarlar

Şehir, gün sayısı, kedi ve çay, sade görünüm sınırı, geliştiren, dönem, alt not.

Bu bir öğrenci projesidir, resmi deprem uyarısı değildir.

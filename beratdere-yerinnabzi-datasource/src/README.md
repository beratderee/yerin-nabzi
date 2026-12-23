# Yerin Nabzı Deprem Verisi

EMSC'den deprem verisi getiren Grafana veri kaynağı. Anahtar veya şifre gerekmez. **Geliştiren: Berat Dere, Güz 2026**

## Sorgu ayarları

| Ayar               | Anlamı                                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Akış: Canlı        | Geçmiş depremleri yükler, sonra WebSocket ile yenilerini ekler. Aralık "now" ile bitmiyorsa yalnızca geçmişi getirir. |
| Akış: Geçmiş       | Yalnızca seçili zaman aralığı.                                                                                        |
| Akış: Tekrar oynat | Seçili aralığı, belirlenen sürede baştan sona oynatır.                                                                |
| Bölge              | Türkiye ve çevresi, Marmara, Ege, Dünya.                                                                              |
| En küçük büyüklük  | Bundan küçük depremler alınmaz.                                                                                       |

Sonuç sütunları: `time`, `mag`, `region`, `lat`, `lon`, `depth`, `agency`, `id`.

## Nasıl çalışır?

- Sayfadaki bütün paneller tek bir WebSocket bağlantısını paylaşır (`src/lib/liveFeed.ts`).
- Bağlantı koparsa 1 saniyeden 30 saniyeye uzayan aralarla yeniden dener, bağlanınca kaçırdıklarını geçmişten tamamlar.
- EMSC bir depremi sonradan düzeltebilir. Düzeltme aynı satırı günceller, sınırın altına inerse satırı kaldırır.
- EMSC'ye ulaşılamazsa hata Grafana'da görünür, boş sonuç gibi gösterilmez.
- Tek sorguda en fazla 1000 deprem alınır, sınıra gelinirse uyarı çıkar.

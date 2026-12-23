# Işık Haritası

Depremleri noktalardan oluşan gerçek bir Türkiye haritasında ışık olarak gösteren Grafana paneli. **Geliştiren: Berat Dere, Güz 2026**

- **Renk:** Büyüklük. Mor 3, pembe 4, turuncu 5, sarı 6 ve üzeri.
- **Halka:** Yayılan S dalgası. Hızı 3,5 km/sn kabul edilir ve 30 kat hızlı oynatılır.
- **Tıklama:** Bir depreme tıklayınca dalgası oynar ve diğer paneller de o depreme geçer.
- **Ayarlar:** Şehir, resmi kaynak uyarısı sınırı, geliştiren, dönem, alt not.

Harita noktaları Natural Earth sınırlarından üretilir: `npm run build:map`. Kurulum bir üst klasördeki README'de.

# Yerin Nabzı

Türkiye ve çevresindeki depremleri canlı alıp Boğaz manzarasında gösteren Grafana projesi.
MIS 233 Advanced Web Development final projesi. **Geliştiren: Berat Dere, Güz 2026**

**Tanıtım videosu:** [YouTube'da izle](https://youtu.be/ZGM9pKFVjGE) (1 dk 44 sn)

![Yerin Nabzı paneli Grafana'da: güneşin içinde son depremin büyüklüğü, Boğaz'ın sularında son 10 günün depremleri](docs/yerin-nabzi.jpg)

| Işık Haritası | Bu normal mi? |
| --- | --- |
| ![Van'daki 5,3 depreminin dalgası noktalı Türkiye haritasında yayılıyor](docs/isik-haritasi.jpg) | ![Model, 5,3 için büyük olasılıkla artçı diyor](docs/bu-normal-mi.jpg) |
| **Hazır mıyım?** | **Bana haber ver, gelen mail** |
| ![Deprem çantası listesi, işaretledikçe dolan çanta](docs/hazir-miyim.jpg) | <img src="docs/deprem-maili.jpg" width="260" alt="Deprem maili: büyüklük, dalganın varış süresi ve modelin cevabı"> |

## Klasörler

| Klasör | Ne yapar? |
| --- | --- |
| `beratdere-yerinnabzi-datasource` | Veri kaynağı. EMSC'den geçmiş depremleri HTTP ile, yenileri WebSocket ile alır. |
| `beratdere-yerinnabzi-panel` | Yerin Nabzı. Son günlerin depremlerini Boğaz manzarasında gösterir. |
| `beratdere-isikharitasi-panel` | Işık Haritası. Depremleri ve yayılan dalgayı noktalı Türkiye haritasında gösterir. |
| `beratdere-bunormalmi-panel` | Bu normal mi? Son bir yıldan öğrenen model, depremin olağan mı, seyrek mi, artçı mı olduğunu açıklar. |
| `beratdere-hazirmiyim-panel` | Hazır mıyım? AFAD bilgileriyle deprem öncesi, anı ve sonrası; işaretlenebilir çanta listesi. |
| `beratdere-banahaberver-panel` | Bana haber ver. Giriş yapan kullanıcı, seçtiği depremler için mail alır. |
| `haberci` | Mailleri gönderen küçük Node.js servisi. |
| `shared` | Panellerin ve mail servisinin ortak kodu. |
| `provisioning` | Hazır Grafana sayfaları ve veri kaynağı ayarı. |

## Çalıştırma

Gerekenler: Node.js 24.5 veya üzeri, Docker, internet. Grafana üyeliği gerekmez.
Depoyu indirdikten sonra proje klasöründe:

```bash
npm install
npm run build
npm start
```

| Adres | İçerik |
| --- | --- |
| <http://localhost:3000/d/yerin-nabzi> | Canlı depremler |
| <http://localhost:3000/d/yerin-nabzi-tekrar> | Son 10 gün, 30 saniyede tekrar oynatılır |
| <http://localhost:3000/d/yerin-nabzi-ornek> | Örnek veri, EMSC'ye bağlanmaz. Bu normal mi? ve Bana haber ver panelleri yoktur. |
| <http://localhost:8025> | Deneme gelen kutusu. Bütün mailler buraya düşer, dışarı çıkmaz. |

Durdurmak için `npm run stop`. Hesaplar ve mail kayıtları silinmez. Testler için `npm test`.

## Nasıl yapıldı?

```mermaid
flowchart LR
  EMSC["EMSC deprem verisi"] -- "HTTP ve WebSocket" --> Kaynak["Veri kaynağı eklentisi"]
  Kaynak --> Paneller["Yerin Nabzı, Işık Haritası, Bu normal mi?, Hazır mıyım?"]
  Haber["Bana haber ver"] -- "Grafana üzerinden, imzalı kimlikle" --> Haberci["haberci servisi"]
  EMSC -- "dakikada bir" --> Haberci
  Haberci --> Kutu["Mail kutusu"]
```

- Eklentilerin iskeleti Grafana'nın `@grafana/create-plugin` aracıyla kuruldu. `.config` klasörleri ve `AGENTS.md` gibi dosyalar o aracın şablonundan gelir.
- Arayüz React ve TypeScript ile yazıldı. Çizimler SVG, haritadaki noktalar canvas ile çizilir.
- Ortak parçalar `shared` klasöründedir. Bütün klasörler npm workspaces ile tek komutla derlenir.
- Yapay zekâ modeli hazır kütüphane kullanmadan yazıldı ve tarayıcıda çalışır. Yöntemi [kendi README'sinde](beratdere-bunormalmi-panel/README.md) anlatılır.

## Paneller birlikte nasıl çalışır?

- Bütün paneller tek sorguyu paylaşır. Bu sorgu son günleri ve modelin öğrendiği son bir yılı getirir.
- Yerin Nabzı'nda veya Işık Haritası'nda bir depreme tıklayınca bütün paneller o depreme geçer. Aynı depreme yeniden tıklayınca en yenisine dönülür.
- Son 24 saatte 5 veya üzeri bir deprem varsa Hazır mıyım? paneli "Sonrası" bölümünü kendisi açar.
- Bana haber ver panelinden giden maillerde Bu normal mi? modelinin cevabı da yer alır.
- Çanta listesi giriş yapan kullanıcı için Grafana'da, giriş yapılmadıysa tarayıcıda saklanır.

## İstenen bonuslar

| Bonus | Nerede? |
| --- | --- |
| Datasource usage | Örnek sayfa, Grafana'nın hazır TestData kaynağını kullanır |
| Datasource add | `beratdere-yerinnabzi-datasource` |
| Datasource ops | REST API, sorgu ayarları, tabloya çevirme, hata durumları, tekrar oynatma |
| WebSocket | `beratdere-yerinnabzi-datasource/src/lib/liveFeed.ts` |
| Panel ops | Ayarlar, tıklama ve üzerine gelme, panellerin birlikte çalışması, telefon görünümü |
| Additional panel | Işık Haritası, Bu normal mi?, Hazır mıyım?, Bana haber ver |
| AI | `beratdere-bunormalmi-panel/src/model` |
| Test | `npm test` |
| Documentation, good code | README'ler ve kaynak kod |
| GitHub | Bu depo |
| YouTube | [Tanıtım videosu](https://youtu.be/ZGM9pKFVjGE) |

## Bilinmesi gerekenler

- Bu bir öğrenci projesidir, resmi deprem uyarısı değildir. Doğru bilgi için AFAD ve Kandilli izlenmelidir.
- "Canlı", EMSC'nin yayımladığı andır. EMSC bir depremi genellikle olduktan dakikalar sonra yayımlar.
- Sudaki dalgalar gerçek sismograf kaydı değildir. Depremin saatinden ve büyüklüğünden çizilir.
- Dalganın varış süresi tahmindir: uzaklık / 3,5 km/sn.
- Işık Haritası'nda dalga gerçeğinden 30 kat hızlı oynar. Işığın genişliği çizim tercihidir, hissedilen alanı göstermez.
- Hazır mıyım? panelindeki maddeler AFAD'ın iki sayfasından kısaltılmıştır, bağlantıları panelde yazar.
- Bu normal mi? panelinin cevabı bir tahmindir, deprem öngörüsü değildir. Yöntem, ölçülen doğruluk ve sınırlar [kendi README'sinde](beratdere-bunormalmi-panel/README.md).
- Mail, EMSC'nin yayımlamasından sonra gelir, erken uyarı değildir. Bilgisayar kapalıyken mail gitmez. Ayrıntılar [haberci README'sinde](haberci/README.md).
- Harita: [Natural Earth](https://www.naturalearthdata.com/), kamu malı.
- Veri: [EMSC](https://www.seismicportal.eu/), CC BY 4.0.

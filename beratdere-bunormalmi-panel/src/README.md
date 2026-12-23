# Bu normal mi?

Seçili depremin o yer için olağan olup olmadığını açıklayan Grafana paneli. Cevabı, son bir yılın depremlerinden tarayıcıda öğrenen bir yapay zekâ modeli verir. **Geliştiren: Berat Dere, Güz 2026**

- **Cevap:** "Burası için olağan", "Burası için seyrek" veya "Büyük olasılıkla artçı", nedeniyle birlikte.
- **Noktalar:** Her nokta bir deprem, her sütun bir hafta. Sarı bağımsız, turuncu başka bir depremin tetiklediği. Aynı dizinin noktaları parlak kalır.
- **Tıklama:** Son günlerin noktalarına tıklayınca bütün paneller o depreme geçer.
- **Ayarlar:** Yakın sayılan mesafe, resmi kaynak uyarısı sınırı, geliştiren, dönem.

Veri kaynağı sorgusunda "Son bir yılı da getir" açık olmalıdır. Kurulum bir üst klasördeki README'de.

## Yöntem

Soru şu: Bir deprem kendiliğinden mi oldu, yoksa öncekilerden biri mi tetikledi? EMSC bunu söylemez, yani etiketli veri yoktur. Model bunu gözetimsiz öğrenir.

Kullanılan model uzay-zaman Hawkes süreci, öğrenme yöntemi beklenti-enbüyütme (EM):

1. **E adımı:** Her deprem için, önceki 25 gündeki her depremin onu tetiklemiş olma olasılığı hesaplanır.
2. **M adımı:** Bu olasılıklara göre tetiklemenin zamana, uzaklığa ve büyüklüğe nasıl bağlı olduğu yeniden öğrenilir.
3. Olasılıklar değişmeyene kadar tekrarlanır. Yaklaşık 17 tur, bir saniyeden kısa sürer.

Artçının artçısı da ilk depreme bağlanır: olasılıklar zincir boyunca taşınır (`src/model/sequences.ts`).

Hazır yapay zekâ servisi veya kütüphanesi kullanılmaz, veri tarayıcıdan çıkmaz. Yöntemin kaynağı: Marsan ve Lengliné, [Extending Earthquakes' Reach Through Cascading](https://doi.org/10.1126/science.1148783), Science 319, 2008.

## Ne kadar doğru?

`npm run evaluate` güncel veriyi indirip aşağıdaki ölçümleri tekrarlar. 23 Aralık 2026 sonuçları:

| Ölçüm                               | Sonuç                                                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Modelin görmediği 6 ayda 407 deprem | Sabit bir ortalamaya göre deprem başına 1,38 nat kazanç. Olan depremlere yaklaşık 4 kat yüksek olasılık vermiş. |
| Tetikleme olmayan yapay kataloglar  | Depremlerin %4'üne yanlışlıkla "tetiklenmiş" diyor.                                                             |
| Tetikleme olan yapay kataloglar     | %80'den emin olduğu durumların %95'inde haklı.                                                                  |

İlk sürüm bir yıl geriye bakıyordu. Görmediği aylarda puanı daha yüksekti (1,52), ama yapay kataloglarda hiç olmayan artçılar buluyordu (%30). Sürekli deprem olan yerleri dizi sanıyordu. Panelin işi açıklamak olduğu için 25 günlük pencere seçildi.

## Sınırlar

- Deprem öngörüsü değildir. Bir sonraki depremin yerini veya zamanını söylemez.
- "Seyrek" yalnızca son bir yılla karşılaştırmadır. Bir yıl, büyük depremlerin sıklığını anlamaya yetmez.
- 3'ten küçük depremler için yorum yapmaz, çünkü kayıtlar eksiktir.
- Haritanın kenarındaki depremlerde, sınırın dışında kalan tetikleyiciler görülmez.

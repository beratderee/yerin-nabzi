# Haberci

"Bana haber ver" panelinin arkasındaki küçük Node.js servisi. Kayıtları tutar, dakikada bir EMSC'ye bakar, uyan bir deprem olunca mail atar. **Geliştiren: Berat Dere, Güz 2026**

## Nasıl çalışır?

1. Panel, isteği Grafana üzerinden gönderir. Servisin dışarıya açık kapısı yoktur.
2. Grafana isteğe kullanıcının imzalı kimliğini ekler. Servis imzayı Grafana'nın açık anahtarıyla doğrular (`src/identity.ts`).
3. Mail yalnızca o kimlikteki adrese gider. Panel adres göndermez, bu yüzden kimse başkasını kaydedemez.
4. Mailde "Bu normal mi?" panelinin modelinden gelen cevap da yer alır. Model alınamazsa mail onsuz gider.

- Aynı deprem aynı kişiye bir kez yazılır. Gönderilemeyen mail bir dakika sonra yeniden denenir.
- 2 saatten eski depremler yeni gibi gönderilmez. Bilgisayar kapalıyken olanlar için sonradan mail gelmez.
- Kayıtlar `haberci-data` adlı Docker alanında, tek bir JSON dosyasında durur.

## Deneme kutusu ve gerçek mail

Mailler normalde [Mailpit](https://mailpit.axllent.org/) deneme kutusuna düşer: <http://localhost:8025>. Oradan dışarı mail çıkmaz.

Gerçek adreslere göndermek için proje klasöründe `.env` dosyası açılıp kendi mail sunucun yazılır, sonra `npm start` yeniden çalıştırılır:

```
SMTP_URL=smtps://kullanici:sifre@smtp.ornek.com
MAIL_FROM=Yerin Nabzı <adresin@ornek.com>
INBOX_URL=
```

`.env` paylaşılmamalıdır, `.gitignore` içindedir. Grafana hesap açarken mail adresini doğrulamaz, bu yüzden gerçek gönderim yalnızca kendi hesabınla denenmelidir.

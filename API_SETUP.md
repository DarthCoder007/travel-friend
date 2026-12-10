# Canlı Fiyatlar: API Kurulum Rehberi

Travel Friend iki modda çalışır:

| Mod | Ne zaman | Ekranda |
| --- | --- | --- |
| **Canlı veri** | `.env.local` içinde geçerli bir `SERPAPI_API_KEY` varsa | Sonuç başlığının yanında yeşil **Canlı veri** etiketi |
| **Örnek veri** | Anahtar yoksa, kota dolduysa veya sağlayıcı hata verirse | Sarı **Örnek veri** etiketi (üzerine gelince nedeni yazar) |

Uygulama canlı veri alamadığında hata vermez, örnek verilere geçer. Anahtar eklenince ek bir ayar yapmadan canlı moda döner.

---

## 1. Neden Amadeus değil de SerpApi?

İlk plan Amadeus Self-Service API'siydi. Amadeus bu servisi ücretsiz test ortamıyla birlikte **17 Temmuz 2026'da kapattı**. Yeni anahtar alınamıyor; erişim artık yalnızca ücretli kurumsal sözleşmeyle mümkün.

Onun yerine **SerpApi** kullanılıyor. SerpApi, Google Flights ve Google Hotels sonuçlarını tek bir anahtarla JSON olarak verir. Ücretsiz planı kayıt olunca hemen kullanılabilir.

- **Uçuşlar:** Google Flights fiyatları. Yalnızca THY, Pegasus, AJet ve SunExpress uçuşları istenir.
- **Konaklama:** Google Hotels'teki oteller ve kiralık evler. Kiralık evler Vrbo, Booking.com gibi sitelerden gelir.
- **İsteğe bağlı Airbnb:** `RAPIDAPI_KEY` tanımlıysa kiralık evler doğrudan Airbnb'den gelir (bkz. bölüm 8). Bu durumda otelleri yine SerpApi verir ve ikisi tek listede birleşir.

Bütün isteklerde para birimi `TRY`, ülke `tr`, dil `tr` olarak gönderilir.

---

## 2. `.env.local` dosyası

Proje ana dizininde (`package.json` ile aynı yerde) `.env.local` adında bir dosya oluştur. Hazır şablon için `.env.example` dosyasını kopyalayabilirsin:

```bash
cp .env.example .env.local
```

İçeriği şöyle olmalı:

```bash
# Zorunlu (canlı veri için): SerpApi özel anahtarın
SERPAPI_API_KEY=buraya_serpapi_anahtarini_yapistir

# İsteğe bağlı: anahtar dursa bile örnek veriye zorlamak için "off" yaz
LIVE_DATA=

# İsteğe bağlı: günde en fazla kaç SerpApi araması yapılsın (varsayılan 8, 0 = sınırsız)
SERPAPI_DAILY_LIMIT=

# İsteğe bağlı: /api/cron/* uçlarını korur (Kampanya Radarı yenileme, fiyat alarmı taslağı)
CRON_SECRET=uzun_rastgele_bir_metin

# İsteğe bağlı: kiralık evleri doğrudan Airbnb'den çekmek için (bölüm 8)
RAPIDAPI_KEY=buraya_rapidapi_anahtarini_yapistir
RAPIDAPI_AIRBNB_HOST=airbnb13.p.rapidapi.com
```

| Değişken | Zorunlu mu | Açıklama |
| --- | --- | --- |
| `SERPAPI_API_KEY` | Canlı veri için evet | Boş bırakılırsa uygulama örnek verilerle çalışır. |
| `LIVE_DATA` | Hayır | `off` yazılırsa canlı veri kapanır. Demo ve test için kullanışlı. |
| `SERPAPI_DAILY_LIMIT` | Hayır | Günlük arama tavanı. Varsayılan 8 (ücretsiz planın ayda 250 aramasına denk gelir). Ücretli planda yükselt; `0` sınırı kaldırır. |
| `CRON_SECRET` | Production'da evet | Cron uçları bu sır olmadan production'da kapalıdır. `openssl rand -hex 32` ile üretebilirsin. |
| `RAPIDAPI_KEY` | Hayır | RapidAPI anahtarın. `RAPIDAPI_AIRBNB_HOST` ile birlikte tanımlanırsa kiralık evler Airbnb'den gelir. SerpApi anahtarı da gerekir. |
| `RAPIDAPI_AIRBNB_HOST` | Hayır | Abone olduğun Airbnb API'sinin adresi, ör. `airbnb13.p.rapidapi.com`. Güvenlik için yalnızca `*.p.rapidapi.com` adresleri kabul edilir. |

**Önemli:**
- `.env.local` dosyası `.gitignore` sayesinde Git'e girmez. Anahtarı asla commit'leme, ekran görüntüsünde paylaşma ya da `NEXT_PUBLIC_` önekiyle tanımlama. Bu önek değişkeni tarayıcıya gönderir.
- Değişkenleri değiştirdikten sonra sunucuyu yeniden başlat (`npm run dev` veya `npm run build && npm start`).

---

## 3. SerpApi anahtarı nasıl alınır? (ücretsiz)

1. **https://serpapi.com** adresine git ve sağ üstten **Register**'a tıkla.
2. E-posta ve şifreyle ya da Google/GitHub hesabınla kayıt ol.
3. Gelen e-postadaki bağlantıyla hesabını doğrula. SerpApi bazı hesaplarda telefon doğrulaması da isteyebilir.
4. Plan seçme ekranında **Free Plan**'ı seç. Kart bilgisi gerekmez.
5. Panelde **Api Key** sayfasını aç (doğrudan adres: https://serpapi.com/manage-api-key). **Your Private API Key** altındaki uzun metni kopyala.
6. Kopyaladığın metni `.env.local` içindeki `SERPAPI_API_KEY=` satırının sonuna yapıştır.
7. Sunucuyu yeniden başlat, `/ucuslar` sayfasında bir arama yap ve başlıkta yeşil **Canlı veri** etiketini gör.

> Ekran ve menü adları SerpApi tarafında zamanla değişebilir. Anahtar her zaman hesap panelinde "API Key" başlığı altındadır.

**Ücretsiz plan:** ayda 250 arama, saatte en fazla 50 arama. Güncel limitler için https://serpapi.com/pricing sayfasına bak. Kalan aramanı panelin ana sayfasında görebilirsin.

---

## 4. Kota: hangi işlem kaç arama harcar?

| İşlem | SerpApi araması |
| --- | --- |
| Tek yön uçuş araması | 1 |
| Gidiş-dönüş uçuş araması | 1 (havayolunun gidiş-dönüş paket fiyatı tek aramada gelir) |
| Konaklama araması | 2 (oteller + kiralık evler); Airbnb açıksa 1 SerpApi + 1 RapidAPI isteği |
| Aynı aramayı 2 saat içinde tekrarlamak | 0 (sunucu önbelleği) |
| Kayıtlı rota fiyat kontrolü (Bildirim Merkezi) | Uçuş aramasıyla aynı; önbellekteyse 0 |

Kotayı korumak için kurulan önlemler:

- **Sunucu önbelleği:** Aynı arama 2 saat boyunca sağlayıcıya tekrar gönderilmez.
- **Günlük tavan:** `SERPAPI_DAILY_LIMIT` dolunca o gün örnek veriye geçilir ve etikette nedeni yazar.
- **Mola:** SerpApi "kota doldu" (429) veya "geçersiz anahtar" (401) dönerse sağlayıcı 30 dakika boyunca hiç çağrılmaz.

Bu sayaçlar sunucunun belleğinde tutulur. Sunucu yeniden başlarsa veya Vercel gibi bir ortamda birden fazla sunucu örneği çalışırsa sayaçlar ayrı tutulur. Kesin sınır için SerpApi panelindeki kullanım sayısına bak.

> Bildirim Merkezi kayıtlı rotaları uygulama açıkken 6 saatte bir kontrol eder. Çok sayıda kayıtlı rota, ücretsiz planda günlük tavanı hızla doldurabilir.

---

## 5. Canlı modu doğrulama ve sorun giderme

Sonuç başlığındaki etikete bak. **Örnek veri** görünüyorsa üzerine gelince neden yazar:

| Mesaj | Ne yapmalı |
| --- | --- |
| "API anahtarı tanımlı değil" | `.env.local` dosyasının ana dizinde olduğunu, değişken adının doğru yazıldığını kontrol et ve sunucuyu yeniden başlat. |
| "API anahtarı geçersiz" | Anahtarı SerpApi panelinden yeniden kopyala; başında veya sonunda boşluk ya da tırnak kalmasın. |
| "arama kotası doldu" | Aylık veya saatlik limit doldu. Ayın yenilenmesini bekle veya planını yükselt. |
| "Bugünkü canlı arama limiti doldu" | `SERPAPI_DAILY_LIMIT` değerini artır ya da ertesi günü bekle. |
| "zamanında yanıt vermedi" / "bir sorun oluştu" | Geçici bir sağlayıcı sorunu; biraz sonra tekrar dene. |

Sunucu terminalinde `[api/flights] canlı veri alınamadı (...)` satırı da hatanın ayrıntısını gösterir. Anahtar bu loglara asla yazılmaz.

API uçlarını doğrudan da deneyebilirsin:

```bash
curl "http://localhost:3000/api/flights?from=ISTANBUL&to=FCO&depart=2027-01-10&return=2027-01-14&adults=2&children=0"
curl "http://localhost:3000/api/accommodations?city=roma&checkin=2027-01-10&checkout=2027-01-14&adults=2&children=0&rooms=1"
```

Yanıttaki `"source"` alanı `"live"` ya da `"mock"` değerini alır. Örnek veride `"notice"` alanı nedeni söyler.

---

## 6. Vercel'e (veya başka bir sunucuya) yükleme

`.env.local` yalnızca senin bilgisayarında çalışır. Yayındaki site için aynı değişkenleri barındırma ortamına ekle. Vercel'de bu yol: **Project → Settings → Environment Variables**. Ardından projeyi yeniden deploy et.

---

## 7. Canlı veride bilinmesi gerekenler

- **Gidiş-dönüş fiyatı:** Havayolunun gerçek gidiş-dönüş paket fiyatıdır (tek aramada gelir). Google bu aramada dönüş uçuşunun saatlerini vermez; kartta dönüş tarihi yazar, dönüş uçuşunu Google Flights'ta seçersin. Dönüş saatlerini de göstermek her uçuş için ayrı bir arama gerektirirdi.
- **Bileti Kaynağında Doğrula ↗:** Her uçuş kartının altındaki bu link, aynı aramanın Google Flights sayfasını açar. Örnek veride de aynı rota ve tarihler için gerçek Google Flights araması açılır.
- **Fiyat toplamı:** Google'ın uçuş fiyatı tüm yolcuların toplamıdır (2 yetişkin = 2 × 1 yetişkin; canlı API ile doğrulandı).
- **Bagaj ve hizmetler:** Google Flights bunları vermez. Kartlarda havayolunun temel tarife kuralı gösterilir ve "satın almadan önce kontrol et" notu çıkar.
- **Çocuklu aramalar:** "Yetişkin başı" fiyat tahminidir. Toplam fiyat Google'ın verdiği tutardır.
- **Kampanyalar:** Kampanya Radarı'ndaki kampanyalar örnek veridir. Canlı fiyatlara indirim uygulamaz.
- **Konaklama fiyat şeffaflığı:** Kartta yalnızca kaynağın açıkça söylediği gösterilir.
  - Yeşil **Net Toplam Fiyat (Vergi & Temizlik Dahil)**: Airbnb fiyat dökümünde temizlik ücreti ve vergi satırı varsa.
  - Yeşil **Net Toplam Fiyat (Vergiler Dahil)**: Google vergi sonrası fiyatı ayrıca verirse (oteller).
  - "Temizlik ücreti dahil · vergiler kaynakta netleşir": Airbnb toplamı var ama vergi satırı yoksa.
  - "Vergi ve ek ücretler kaynakta netleşir": Kaynak bir şey söylemiyorsa. `gl=tr` ile Google Hotels vergi ayrımını göndermediği için Google kaynaklı ilanların çoğunda bu not görünür.
- **Fotoğraflar:** Google Hotels ve Airbnb fotoğrafları gösterilir. Fotoğraf yoksa ya da yüklenemezse kart ikonlu renkli görünüme döner.
- **Konaklama:**
  - Google Hotels'te oda sayısı parametresi yoktur. Birden fazla oda için grup odalara bölünerek aranır ve oda fiyatı oda sayısıyla çarpılır.
  - Merkeze uzaklık bilinmediği için gösterilmez.
  - Puanı olmayan ilanlar listelenmez.
  - Çocuk yaşları formda sorulmadığı için 8 kabul edilir.
- **Kesin fiyat:** Gösterilen fiyatlar bilgi amaçlıdır. Satın alma veya rezervasyon her zaman satıcının sitesinde yapılır.

---

## 8. İsteğe bağlı: Airbnb (RapidAPI)

Bu ayar açıkken kiralık evler doğrudan Airbnb'den gelir. Kartlarda şunlar görünür:
- gerçek fotoğraflar,
- yatak odası, yatak ve banyo sayısı,
- Süper Ev Sahibi bilgisi,
- temizlik ücreti dahil toplam fiyat,
- tarihlerle birlikte ilana giden Airbnb linki.

Oteller yine SerpApi'den gelir. Bu ayar çalışması için SerpApi anahtarı da gerekir.

**Önemli:** RapidAPI'deki Airbnb API'leri Airbnb'nin resmi API'si değildir; üçüncü taraflarca sunulur. Adaptör "Airbnb13" tarzı `GET /search-location` uç noktasına göre yazıldı, ama gerçek bir anahtarla **henüz denenmedi**.
- Yanıt okunamazsa, anahtar geçersizse veya kota dolarsa uygulama bozulmaz; kiralık evler Google Hotels'ten gelir ve terminalde nedeni yazar.
- Başka bir Airbnb API'si seçersen yalnızca `src/lib/stays/live/airbnbRapid.ts` içindeki `parseResult` uyarlanır. Geliştirme modunda terminal, ilk ilanın alan adlarını `[airbnb] ilk ilan alanları:` satırında gösterir; bu, uyarlamayı kolaylaştırır.

Anahtarı almak için:

1. **https://rapidapi.com** adresinde **Sign Up** ile hesap aç ve e-postanı doğrula.
2. Arama kutusuna **Airbnb13** (veya kullanmak istediğin Airbnb API'sini) yaz ve API'nin sayfasını aç. Son güncelleme tarihine ve kullanıcı yorumlarına bak; çalışmayan API'ler de listede kalabiliyor.
3. **Pricing** sekmesinden ücretsiz **Basic** planına **Subscribe** ol. Bazı API'ler ücretsiz planda da kart bilgisi ister; aylık istek limitini not et.
4. **Endpoints** (Playground) sekmesinde, örnek isteğin başlıklarında iki değer göreceksin:
   - `X-RapidAPI-Key`: senin anahtarın → `RAPIDAPI_KEY`
   - `X-RapidAPI-Host`: API'nin adresi (ör. `airbnb13.p.rapidapi.com`) → `RAPIDAPI_AIRBNB_HOST`
5. İkisini `.env.local` dosyasına ekle ve sunucuyu yeniden başlat.
6. Bir konaklama araması yap. Kartlarda kırmızı **Airbnb** etiketi ve "Fiyat kaynağı: Airbnb" yazısı görünmeli. Görünmüyorsa terminaldeki `[api/accommodations] Airbnb (RapidAPI) …` satırı nedenini söyler.

Airbnb istekleri de 2 saat önbelleğe alınır; "geçersiz anahtar" veya "kota doldu" yanıtından sonra 30 dakika denenmez.

---

## 9. Amadeus erişimin olursa

Amadeus ile kurumsal (Enterprise) sözleşmen varsa, Amadeus Flight Offers Search için de aynı şekilde bir eşleyici yazılabilir. Konumu `src/lib/flights/live/` klasörü, seçimi `src/app/api/flights/route.ts` içinde yapılır. Arayüz, `FlightOffer` biçimine çevrilen her kaynağı olduğu gibi gösterir.

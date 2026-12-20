# Worthly — AI Destekli Akıllı Alışveriş Danışmanı

> **Slogan:** "Fiyatına değil, hayatındaki değerine bak."

Bu doküman, **Worthly** mobil uygulamasının (iOS & Android) ürün geliştirme stratejisini, teknik mimarisini, gerekli araçları ve **GitHub Copilot** (veya diğer AI kodlama asistanları) tarafından otonom/yarı-otonom olarak geliştirilebilmesi için gereken tüm teknik spesifikasyonları içerir.

## 1. Fikri Nasıl Geliştiririz? (Ürün Stratejisi ve Katma Değer)

Mevcut MVP (Minimum Viable Product) fikrini pazardaki benzerlerinden ayırıp kullanıcı bağımlılığı (retention) yaratmak için şu özellikler planlanmıştır:

* **Hızlı ve Sürtünmesiz Deneyim (Frictionless UX):** Kullanıcı mağazada ürünün fotoğrafını çektiğinde fiyat etiketini de yakalarsa OCR/Vision AI fiyatı otomatik doldurmalı.

* **Bütçe ve Alternatif Önerisi:** "Bir daha düşün" kararı çıktığında, AI kullanıcıya *"Bu fiyata şunu yapmak yerine şunu alabilirsin"* veya *"Bunun 2. el/daha uygun alternatifine bak"* gibi yapıcı öneriler sunmalı.

* **Akıllı Bildirimler (Retention):** Kullanıcı envanterine bir ürün eklediğinde (örneğin bir spor ayakkabı), uygulama haftada bir nazikçe *"Bu hafta koşu ayakkabını giydin mi? Kullanım maliyetini düşürelim!"* diye bildirim göndermeli.

* **Oyunlaştırma (Gamification):** "En Verimli Yatırım", "Dolap Süsü" gibi rozetler. Alışveriş karnesi aylık olarak paylaşılabilir (Instagram Story formatında) bir özet kartı üretmeli.

* **Gelecek Faz (Monetization):**

  * *Freemium:* Ayda 5 ücretsiz AI taraması ve envanterde max 10 ürün.

  * *Worthly Pro (Abonelik):* Sınırsız tarama, sınırsız envanter, detaylı harcama analizleri ve alternatif ürün önerileri.

## 2. Gerekli Araçlar ve Teknoloji Yığını (Tech Stack)

Bu teknoloji yığını, hem iOS hem Android'de tek kod tabanıyla hızlı geliştirme yapmak hem de GitHub Copilot'un en yüksek doğrulukla kod üretebilmesi için seçilmiştir.

* **Mobil Framework:** **React Native (Expo - Managed Workflow)** + **TypeScript**

  * *Neden?* Expo Router, Kamera ve Bildirim API'leri çok stabildir. Copilot, TypeScript ve React Native konusunda çok başarılıdır.

* **UI & Styling:** **NativeWind (Tailwind CSS for React Native)** + **Lucide React Native** (İkonlar).

* **State Management:** **Zustand** (Hafif, hızlı ve boilerplate kodu az).

* **Backend & Veritabanı:** **Supabase** (PostgreSQL, Auth, Storage).

  * *Neden?* Fotoğrafları saklamak (Storage), kullanıcı girişleri (Auth) ve envanter verilerini tutmak (PostgreSQL) tek çatı altında, sunucu yönetimi gerektirmez.

* **Yapay Zeka (Vision & LLM):** **Google Gemini 1.5 Flash** veya **OpenAI GPT-4o-mini** API.

  * *Neden?* Görüntü tanıma (ürün + fiyat etiketi), hızlı yanıt süresi ve çok düşük maliyet. (Güvenlik için API çağrıları doğrudan mobilden değil, **Supabase Edge Functions** üzerinden yapılmalıdır).

* **Yayınlama & CI/CD:** **EAS (Expo Application Services)** — App Store ve Google Play'e build alıp göndermek için.

* **Abonelik Yönetimi (İleriki Faz):** **RevenueCat**.

## 3. Uygulama Mimarisi ve Klasör Yapısı

GitHub Copilot'un projeyi aşağıdaki klasör yapısına göre oluşturması gerekmektedir:

```
worthly-app/
├── app/                        # Expo Router sayfa yapısı
│   ├── (auth)/                 # Giriş ve Kayıt ekranları
│   │   └── login.tsx
│   ├── (tabs)/                 # Alt menü (Bottom Tab) sekmeleri
│   │   ├── _layout.tsx
│   │   ├── index.tsx           # Ana Sayfa (Envanter & Hızlı Kullanım)
│   │   ├── scan.tsx            # Kamera / Ürün Tarama Ekranı
│   │   └── report.tsx          # Alışveriş Karnesi (İstatistikler)
│   ├── product/
│   │   ├── analyze.tsx         # AI Analiz & Karar Sonucu Ekranı
│   │   └── [id].tsx            # Ürün Detay & Kullanım Geçmişi
│   └── _layout.tsx             # Root Layout
├── components/                 # Tekrar kullanılabilir UI bileşenleri
│   ├── ProductCard.tsx
│   ├── VerdictBadge.tsx        # Değer / Makul / Bir Daha Düşün rozeti
│   └── UsageButton.tsx         # "Bugün Kullandım" butonu
├── lib/                        # Dış servis bağlantıları
│   ├── supabase.ts             # Supabase client yapılandırması
│   └── ai.ts                   # Supabase Edge Function tetikleyicisi
├── store/
│   └── useInventoryStore.ts    # Zustand store
├── types/
│   └── database.ts             # TypeScript veri tipleri
└── supabase/
    └── functions/
        └── analyze-product/    # Vision AI işlemini yapan Edge Function
            └── index.ts

```

## 4. Veritabanı Şeması (Supabase / PostgreSQL)

Copilot, `supabase/migrations/` altında veya SQL editöründe çalıştırılmak üzere aşağıdaki şemayı baz almalıdır:

```
-- Kullanıcı profilleri (auth.users tablosuyla ilişkili)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users PRIMARY KEY,
  full_name TEXT,
  currency TEXT DEFAULT 'TRY',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Envanter ve Taranan Ürünler
CREATE TABLE products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  name TEXT NOT NULL,
  category TEXT,
  price DECIMAL(10, 2) NOT NULL,
  image_url TEXT,
  estimated_uses_per_month INTEGER NOT NULL,
  estimated_lifespan_months INTEGER NOT NULL,
  ai_verdict TEXT CHECK (ai_verdict IN ('worth_it', 'reasonable', 'rethink')),
  ai_reasoning TEXT,
  cost_per_use_estimate DECIMAL(10, 2),
  actual_uses_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'considering' CHECK (status IN ('considering', 'owned', 'skipped')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Kullanım Kayıtları ("Bugün Kullandım" logları)
CREATE TABLE usage_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users NOT NULL,
  used_at DATE DEFAULT CURRENT_DATE,
  UNIQUE(product_id, used_at) -- Günde bir kez kullanım kaydı (isteğe bağlı esnetilebilir)
);

```

## 5. İş Mantığı ve Hesaplama Formülleri

### A. Kullanım Başına Maliyet (Cost Per Use - CPU)

1. **Satın Alım Öncesi Tahmini CPU:**


   $$
   \text{Tahmini CPU} = \frac{\text{Ürün Fiyatı}}{\text{Aylık Tahmini Kullanım} \times \text{Tahmini Ömür (Ay)}}
   $$

2. **Satın Alım Sonrası Gerçek CPU:**


   $$
   \text{Gerçek CPU} = \frac{\text{Ürün Fiyatı}}{\max(1, \text{Toplam Gerçek Kullanım Sayısı})}
   $$

### B. Yapay Zeka (AI) Karar Motoru Prompt'u

Supabase Edge Function içerisinde LLM'e gönderilecek sistem talimatı:

> "Sen **Worthly** uygulamasının dürüst, rasyonel ve arkadaş canlısı alışveriş danışmanısın. Kullanıcı sana bir ürünün fotoğrafını, fiyatını, ayda kaç kez ve kaç ay kullanmayı planladığını gönderiyor.
>
> 1. Görseldeki ürünü tanı (isim ve kategori belirle). Fiyat verilmediyse ve görselde etiket varsa oku.
>
> 2. Kullanım başına maliyeti (CPU) hesapla.
>
> 3. Kategoriye ve fiyata göre gerçekçi bir değerlendirme yap. Kullanıcıya **'worth_it'** (Değer), **'reasonable'** (Makul) veya **'rethink'** (Bir daha düşün) kararlarından birini ver. Gerekiyorsa almamasını açıkça söyle.
>    Yanıtını SADECE aşağıdaki JSON formatında döndür:
>
> ````
> {
>   "product_name": "Ürün Adı",
>   "category": "Giyim / Teknoloji / Ev / vb.",
>   "detected_price": 0,
>   "verdict": "worth_it | reasonable | rethink",
>   "reasoning": "Kullanıcıya yönelik kısa, ikna edici ve samimi 2 cümlelik Türkçe tavsiye."
> }
> ```"
>
> ````

## 6. Adım Adım Geliştirme Yol Haritası (GitHub Copilot Talimatları)

GitHub Copilot ile projeyi geliştirirken aşağıdaki sırayı (task list) takip edin:

### Faz 1: Kurulum ve Altyapı

* \[ \] Expo Router ve TypeScript ile yeni proje başlat: `npx create-expo-app worthly-app -t tabs`

* \[ \] NativeWind (Tailwind CSS), `lucide-react-native`, `@supabase/supabase-js`, `zustand`, `expo-image-picker`, `expo-camera` paketlerini kur.

* \[ \] `lib/supabase.ts` dosyasını oluştur ve ortam değişkenlerini (`.env`) tanımla.

### Faz 2: Veritabanı ve AI Fonksiyonu

* \[ \] `types/database.ts` dosyasında `Product`, `UsageLog` ve `VerdictType` arayüzlerini tanımla.

* \[ \] Supabase Edge Function (`analyze-product`) kodunu yaz: Görüntüyü (base64 veya URL) ve kullanım verilerini alıp AI API'sine gönderen ve JSON dönen fonksiyon.

### Faz 3: Temel Ekranların Kodlanması

* \[ \] **Tarama Ekranı (`app/(tabs)/scan.tsx`):** Kamera veya galeriden fotoğraf seçme, fiyat girişi, "Ne sıklıkla kullanacaksın?" (slider) ve "Ne kadar süre kullanacaksın?" (slider) inputlarını içeren temiz bir form oluştur.

* \[ \] **Analiz Sonucu Ekranı (`app/product/analyze.tsx`):** AI'dan dönen sonucu (`worth_it`, `reasonable`, `rethink`) renk kodlu bir kartta göster (Yeşil: Değer, Sarı: Makul, Kırmızı: Bir Daha Düşün). Altına iki buton ekle: *"Aldım, Envantere Ekle"* (`status: 'owned'`) ve *"Vazgeçtim"* (`status: 'skipped'`).

* \[ \] **Envanter Ekranı (`app/(tabs)/index.tsx`):** Kullanıcının sahip olduğu ürünleri listele. Her kartta ürün fotoğrafı, güncel **Kullanım Başına Maliyet (CPU)** değeri ve tek tıkla çalışan **"Bugün Kullandım"** butonu olsun. Butona basıldığında kullanım sayısı +1 artsın ve CPU anlık olarak düşsün.

* \[ \] **Alışveriş Karnesi (`app/(tabs)/report.tsx`):** Toplam envanter değeri, en düşük CPU'lu **"En Verimli Alışveriş"** ve en yüksek CPU'lu / hiç kullanılmayan **"En Gereksiz Alışveriş"** kartlarını göster.

### Faz 4: UI/UX Cilalama ve Yayına Hazırlık

* \[ \] Koyu/Açık tema uyumluluğu ve akıcı geçiş animasyonları ekle.

* \[ \] `eas.json` dosyasını yapılandırarak iOS (TestFlight) ve Android (Internal Testing) buildlerini al.

* \[ \] App Store ve Google Play için gizlilik politikası, ekran görüntüleri ve slogan odaklı açıklamaları hazırla.

## 7. Gerçekçi İlk Sürüm (MVP) Kapsamı

İlk sürümün amacı, kullanıcının bir ürünü değerlendirmesini, kararını kaydetmesini ve satın aldıysa zaman içinde kullanımını takip etmesini uçtan uca çalışır biçimde sağlamaktır. İlk sürümde özellik sayısını artırmak yerine bu temel akışın güvenilirliği ve veri güvenliği önceliklidir.

### MVP'ye dahil

1. E-posta ile kayıt/giriş ve oturumun güvenli biçimde korunması.
2. Ürünü fotoğrafla veya fotoğrafsız değerlendirme; fiyat, para birimi, kategori ve tahmini kullanım sıklığı/ömrünü elle girebilme.
3. AI analizinden önce girdileri gözden geçirip düzenleyebilme; AI başarısız olursa kullanıcı girdileriyle devam edebilme.
4. Sonucu ve bunun tahmin olduğunu açıkça gösterme; ürünü "aldım", "vazgeçtim" veya daha sonra karar vermek üzere kaydetme.
5. Sahip olunan ürünleri listeleme, ürün detayını görme ve kullanım kaydı ekleme/silme.
6. Kullanıcıya ait ürün ve kullanım kayıtlarının saklanması, çevrim içi bağlantı yokken anlaşılır hata ve yeniden deneme deneyimi.
7. Temel rapor: sahip olunan ürün sayısı, toplam kayıtlı satın alma bedeli ve ürün başına gerçek kullanım maliyeti.
8. Hesabı silme ve kullanıcı verilerini dışa aktarma/silme sürecinin tanımlanması; mağaza gönderimi öncesinde gizlilik metinleri.

### İlk sürümden sonraya bırak

* Push bildirimleri ve kullanım alışkanlığı hatırlatmaları.
* Rozetler, paylaşılabilir sosyal medya kartları ve oyunlaştırma.
* Abonelik, RevenueCat, ücretsiz kullanım kotaları ve ödeme duvarı.
* Otomatik fiyat takibi, web'den ürün/alternatif arama ve ikinci el pazar yeri entegrasyonları.
* Fiyat geçmişi, gelişmiş analitik, sosyal özellikler ve çevrim dışı tam senkronizasyon.

Bu özellikler ancak MVP kullanımı ve kullanıcı geri bildirimi doğrulandıktan, ayrıca maliyet ve gizlilik etkileri değerlendirildikten sonra planlanmalıdır. Freemium limitleri de gerçek AI maliyeti ve kullanım verisi ölçülmeden kesinleştirilmemelidir.

## 8. Ürün Kuralları ve Ölçülebilir Kabul Kriterleri

* Kullanıcı manuel girişle fotoğraf eklemeden de ürün değerlendirmesini tamamlayabilmelidir.
* Fotoğraf ve fiyat etiketi AI tarafından otomatik okunursa, tespit edilen değerler kullanıcıya gösterilmeli ve kaydetmeden önce onaylatılmalıdır. OCR/AI sonucu hiçbir zaman doğrulanmış fiyat gibi sunulmamalıdır.
* Fiyat sıfırdan büyük olmalı; tahmini kullanım ve ömür pozitif, tanımlı makul sınırlar içinde olmalıdır. Sınırlar uygulamada ve sunucu tarafında tutarlı biçimde doğrulanmalıdır.
* AI sonucu geçerli şemaya uymuyorsa uygulama bunu açık hata olarak göstermeli; bozuk/eksik yanıtı sessizce geçerli karar gibi kaydetmemelidir. AI kullanılamadığında manuel değerlendirme/kayıt mümkün olmalıdır.
* Bir ürün için aynı gün ikinci kullanım kaydı oluşturulamaması ürün kuralıdır. Kullanıcı yanlışlıkla eklediği kaydı geri alabilmelidir. Kullanım sayısı, ayrı bir sayaç yerine kullanım kayıtlarından türetilmeli veya kayıtlarla atomik olarak güncellenmelidir.
* Gerçek kullanım maliyeti `satın alma fiyatı / kullanım kayıtlarının sayısı` olarak tanımlanmalı; hiç kullanım yoksa sayı yerine "Henüz kullanılmadı" gösterilmelidir. Tahmini maliyet ile gerçek maliyet arayüzde ayrı adlandırılmalıdır.
* Ana akışlar (kayıt/giriş, ürün değerlendirme, karar kaydetme, kullanım ekleme ve silme, çıkış) gerçek cihaz veya emülatörde uçtan uca doğrulanmalıdır.
* En azından doğrulama, maliyet hesapları, yetkisiz veri erişimi ve AI yanıtı ayrıştırması için otomatik testler bulunmalıdır. Her geliştirme aşamasının sonunda lint, TypeScript kontrolü ve ilgili testler çalıştırılmalıdır.

## 9. Mimari ve Veri Güvenliği İçin Zorunlu Kararlar

### Veri modeli ve erişim

* Tüm kullanıcı verileri için Supabase Row Level Security (RLS) etkinleştirilmeli; `products`, `usage_logs` ve `profiles` tablolarında kullanıcı yalnızca kendi satırlarını okuyup değiştirebilmelidir. Politikalar için olumsuz erişim testleri yazılmalıdır.
* `usage_logs.product_id` ile `products.id` ilişkisi, `user_id` eşleşmesi ve silme davranışı tutarlı biçimde tanımlanmalıdır. Bir kullanıcı başka bir kullanıcıya ait ürün için kullanım kaydı oluşturamamalıdır.
* Profil tablosunun otomatik oluşturulması, kullanıcı silme davranışı, zaman damgalarının UTC saklanıp yerel gösterilmesi ve fiyat/para birimi hassasiyeti migration'larda açıkça tanımlanmalıdır.
* Para hesaplamalarında kayan nokta hatalarından kaçınılmalı; veritabanında uygun `NUMERIC` hassasiyeti kullanılmalı. Tek bir ürünün fiyatı, analiz girdisi ve gösterilen para birimi aynı kaynaktan gelmelidir.
* Mevcut şemadaki `actual_uses_count` değeri `usage_logs` ile zamanla tutarsızlaşabilir. Tercihen sayı loglardan hesaplanmalı; sayaç tutulacaksa güncelleme atomik olmalı ve test edilmelidir. `estimated_uses_per_month` ve `estimated_lifespan_months` alanları için pozitif değer kısıtları eklenmelidir.
* Şema değişiklikleri yalnızca sürümlenmiş Supabase migration dosyalarıyla yapılmalı; canlı veritabanında elle yapılan değişiklikler kaynak koda geri işlenmelidir.

### Fotoğraf ve AI

* Mobil uygulamaya AI sağlayıcı anahtarı veya Supabase `service_role` anahtarı konulmamalıdır. Gizli anahtarlar yalnızca sunucu/Edge Function secret'larında tutulmalı; istemci yalnızca gerekli anonim Supabase anahtarını kullanmalıdır.
* Edge Function, çağıranın kimliğini doğrulamalı; girdi boyutu, fotoğraf türü, istek sıklığı ve bekleme süresini sınırlamalıdır. Kullanıcı başına harcama/istek sınırı izlenebilir olmalıdır.
* Görsel mümkün olan en kısa süre saklanmalı; kalıcı saklama gerekiyorsa kullanıcıya amacı ve silme davranışı bildirilmelidir. AI sağlayıcısına aktarım, saklama ve bölgesel veri işleme koşulları yayın öncesi incelenmelidir.
* AI sağlayıcısı/modeli uygulama mantığından ayrılmalı ve yapılandırmadan seçilmelidir. Model adı, fiyatı, kullanılabilirliği ve görsel girdi desteği geliştirme başında doğrulanmalı; eski veya kullanımdan kaldırılmış model adları sabitlenmemelidir.
* AI yalnızca karar desteğidir; kişisel finansal tavsiye veya objektif ürün kalitesi iddiası olarak sunulmamalıdır. Kullanıcıya kararın kendi tahminlerine ve AI değerlendirmesine dayandığı belirtilmelidir.
* AI çıktısı JSON şemasıyla doğrulanmalı; karar enum'u, metin uzunluğu, fiyat ve kategori alanları denetlenmelidir. Modelin kullanıcı metnini talimat olarak izlemesini önlemek için kullanıcı girdisi ve sistem talimatı ayrılmalı; görselden çıkan metin güvenilmeyen girdi sayılmalıdır.

### Üretim hazırlığı

* `.env` ve yerel secret dosyaları sürüm kontrolü dışında tutulmalı; `.env.example` yalnızca değişken adlarını ve açıklamalarını içermelidir.
* Geliştirme, test ve üretim Supabase/EAS ortamları ayrılmalı; üretim migration'ları ve mağaza yayını açık onay olmadan otomatik çalıştırılmamalıdır.
* Uygulama hataları kişisel veri veya fotoğraf içermeden raporlanmalı; loglarda erişim anahtarları, token'lar, e-posta ve kullanıcı görselleri bulunmamalıdır.
* Kamera/galeri izinleri yalnızca ilgili özellik kullanılırken istenmeli; izin verilmezse manuel ürün girişi çalışmaya devam etmelidir.
* Desteklenen iOS/Android sürümleri, erişilebilirlik (ekran okuyucu, kontrast, metin boyutu), uygulama içi hata durumları ve yüklenme durumları yayın öncesi kontrol edilmelidir.

## 10. Uygulama Sırası ve Teslim Kapıları

Her aşama tamamlanıp doğrulanmadan sonraki aşamanın otomatik olarak başlatılması önerilmez. Özellikle veritabanı, kimlik doğrulama ve üretim yayını için araç bağlantısı tek başına yeterli onay sayılmaz.

1. **Ürün kararlarını netleştir:** İlk kullanıcı kitlesi, ürün değerlendirme dili, varsayılan para birimi, kullanım/ömür sınırları, veri saklama ve MVP dışı özellikleri kararlaştır.
2. **Çalışan uygulama iskeleti:** Expo/TypeScript projesi, navigasyon, tasarım temeli, lint/typecheck/test komutları ve CI. Temiz kurulumdan uygulama açılmalı.
3. **Supabase temeli:** Migration'lar, Auth, RLS, tip üretimi ve yetkisiz erişim testleri. Bir kullanıcı diğerinin verisini hiçbir API yolundan okuyamamalı.
4. **Manuel ürün akışı:** Fotoğraf/AI olmadan ürün oluşturma, karar kaydetme, envanter, kullanım logları, maliyet hesapları ve hata durumları.
5. **AI entegrasyonu:** Sözleşmesi ve şema doğrulaması test edilmiş Edge Function, sağlayıcı secret'ı, limitler, hata/yeniden deneme davranışı ve manuel devam yolu.
6. **Kalite ve gizlilik:** Birim/entegrasyon testleri, erişilebilirlik ve cihaz kontrolleri; gizlilik politikası, veri silme ve destek iletişim süreci.
7. **Kapalı test ve yayın kararı:** EAS development/preview build, TestFlight ve Play Internal Testing; gerçek kullanıcı geri bildirimi, hata oranı ve AI istek maliyeti gözden geçirildikten sonra üretim yayını için ayrı onay.

### Her aşama için tamamlanma tanımı

* İlgili kod ve migration'lar kaynak kontrolünde, sırlar hariç tutulmuş olmalı.
* İlgili otomatik testler, lint ve TypeScript kontrolü başarılı olmalı.
* Kullanıcı akışı emülatörde veya gerçek cihazda doğrulanmış olmalı.
* Hata, boş durum, yüklenme ve izin reddi durumları ele alınmış olmalı.
* Değişiklik ve bilinen sınırlamalar kısa bir teslim notunda belirtilmeli; üretim verisine veya mağaza yayınına etki eden adımlar kullanıcı onayı beklemeli.

## 11. Araçlar Bağlandığında Gerekenler ve Açık Ürün Kararları

Otonom geliştirme başlamadan önce aşağıdakileri hazırlayıp erişim kapsamını en düşük gerekli izinlerle sınırlandırın:

* GitHub deposu ve branch/PR kuralları; CI için test, lint ve typecheck komutları.
* Supabase geliştirme projesi; migration ve Edge Function dağıtımı için ayrı, sınırlı yetkili erişim. Üretim secret'larını sohbet veya kaynak kodla paylaşmayın.
* EAS/Expo hesabı ve gerekli mağaza geliştirici hesapları; mağaza imzalama anahtarları ve üretim yayın izinleri otomasyondan ayrı tutulmalı.
* AI sağlayıcı hesabı, kullanım limiti ve harcama uyarısı; önce geliştirme anahtarı ve düşük limitli test ortamı.
* Uygulamanın adı/marka uygunluğu, destek e-posta adresi, gizlilik politikası barındırma yeri ve kullanıcı verisi silme sorumlusu.

### Onaylanmış ürün kararları

* İlk pazar Türkiye, ilk dil Türkçe; ilk sürümde yalnızca TRY.
* Uygulama adı şimdilik Worthly.
* E-posta/şifre girişine ek olarak Apple ve Google ile giriş MVP kapsamına alınacak. Sağlayıcı yapılandırması, OAuth yönlendirme adresleri ve gerçek cihazdaki giriş akışları test edilmeden özellik tamamlanmış sayılmaz.
* Ürün fotoğrafları AI analizi için geçici işlenecek, kalıcı saklanmayacak.
* “Daha sonra karar ver” ürün durumu MVP'de bulunacak.
* Destek iletişim adresi `halilefeakbunar@gmail.com`; destek formu form alanlarıyla bu adrese adreslenmiş e-posta taslağını kullanıcının e-posta uygulamasında açacak. Kullanıcı Gönder'e basmalıdır; uygulama mesaj gönderilmiş gibi göstermemelidir.
* Projenin şu an için bütçesi yok. Kullanıcı açıkça onaylamadıkça ücretli servis başlatılmayacak, faturalandırma etkinleştirilmeyecek ve ücret doğurabilecek API/mağaza işlemi yapılmayacak.

### Hesap durumu ve maliyet kapısı

* Mevcut olduğu belirtilenler: GitHub, Supabase ve OpenAI veya Google AI sağlayıcı hesabı. Hesapların proje için doğru erişim ve faturalandırma durumunda olduğu henüz doğrulanmış değildir.
* Expo/EAS, Apple Developer ve Google Play Console erişimleri belirsizdir; hesap oluşturma veya ücretli üyelik gerektiren bir adıma başlanmadan önce kullanıcıdan onay alınmalıdır.
* İlk geliştirme; yerel çalıştırma, ücretsiz katmanların güncel sınırlarını kontrol etme ve AI için sahte/mock yanıtlarla test etme üzerine kurulmalıdır. Ücretsiz katmanda bile kullanımın ücret oluşturma olasılığı varsa gerçek API çağrısı yapmadan önce maliyet ve limitler doğrulanmalıdır.
* Gerçek AI analizi, e-posta gönderim servisi, bulut build, özel alan adı, izleme servisi ve mağaza yayını maliyet veya faturalandırma riski taşıyabilir. Bunların her biri için ayrı maliyet teyidi ve açık kullanıcı onayı gerekir. Ücretsiz kota varsayımıyla sessizce ilerlenmemelidir.
* Parola, API anahtarı, kurtarma kodu veya 2FA kodu sohbet mesajı olarak istenmemeli ve kaynak koda yazılmamalıdır. Giriş gerektiğinde kullanıcı ilgili güvenli giriş ekranını kendisi kullanmalıdır.

### Destek formu gereksinimi

* Form mesajı doğrulanmalı, kişisel/gereksiz veri istenmemeli ve başarılı gönderim kullanıcıya açıkça bildirilmelidir.
* Sunucu üzerinden doğrudan e-posta iletimi bir e-posta sağlayıcısı ve gizli anahtar gerektirir; ücretsiz ve faturalandırma riski olmayan bir yöntem doğrulanmadan etkinleştirilmemelidir.
* Seçilen maliyetsiz yöntem, form alanlarını kullanıcının e-posta uygulamasında alıcı ve konu doldurulmuş bir taslak olarak açmaktır. Bu seçenek, kullanıcının e-posta uygulamasına sahip olmasını ve gönder düğmesine basmasını gerektirir; mesaj kendiliğinden gönderilmiş gibi gösterilmemelidir.

### Hâlâ karara bağlanacaklar

1. Ücretsiz katmanların güncel limitleri ve faturalandırma ayarları görülünce hangi servislerin maliyetsiz şekilde kullanılabileceği.
2. Uygulama mağazalarında yayın hedefi ve bunun gerektirdiği hesap/üyelik maliyetleri.

Bu kararlar netleşene kadar güvenli varsayılan: yerel geliştirme ve gerektiğinde mock AI, fotoğrafı kalıcı saklamama, abonelik/hatırlatma eklememe, servislerde faturalandırmayı açmama ve üretim ortamında hiçbir otomatik değişiklik yapmamaktır. Gemini Edge Function geliştirme projesine dağıtılmış olsa da gerçek çağrı ve maliyet limiti doğrulanmadan üretim kullanımı yapılmamalıdır.

## 12. Güncel Proje Durumu (20 Aralık 2026)

Bu bölüm, uygulama geliştirme ve hesap bağlantıları ilerledikçe güncellenir. “Hazır” yalnızca belirtilen parçanın tamamlandığını ifade eder; MVP'nin tüm kabul kriterlerinin geçtiği anlamına gelmez.

### Tamamlananlar

* **GitHub:** `halilefeakbunar/worthly-app` private deposu oluşturuldu. İlk sürüm `main` dalına `b0b098b` commit'iyle push edildi.
* **Yerel uygulama iskeleti:** Expo SDK 58, React Native, TypeScript ve Expo Router kuruldu. Supabase client, temel auth ekranı, envanter, ürün giriş/değerlendirme ve rapor ekranlarının ilk sürümü eklendi.
* **Supabase:** `worthly-dev` adlı Free Plan geliştirme projesi `eu-central-2` bölgesinde oluşturuldu ve `ACTIVE_HEALTHY` duruma ulaştı. Mobil uygulamanın URL ve publishable key'i yerel `.env` dosyasına yazıldı; `.env` Git tarafından yok sayılır ve depoya eklenmemiştir.
* **Veritabanı:** Profiller, ürünler ve kullanım kayıtları tabloları oluşturuldu; RLS politikaları, temel alan doğrulamaları, kullanıcı profili trigger'ı ve indeksler uygulandı. Aynı şema migration dosyası olarak `supabase/migrations/` altında kaynak kontrole eklendi.
* **Gemini backend:** `GEMINI_API_KEY` Supabase Edge Function Secrets içinde tanımlı. JWT doğrulamalı `analyze-product` Edge Function dağıtıldı; giriş kontrolü, görsel boyutu sınırı ve AI JSON yanıtı doğrulaması bulunuyor. Anahtar sohbet veya kaynak koda alınmadı.
* **İlk doğrulama:** `npx tsc --noEmit` ve `npx expo export --platform web` başarılı.

### Devam eden / kısmen tamamlananlar

* **Faz 1 — Altyapı:** Expo, TypeScript, Router, Supabase SDK ve Zustand hazır. Planlanan bütün görsel paketleri/NativeWind entegrasyonu henüz kullanılmıyor; uygulamanın görsel tasarımı ilk iskelet düzeyinde.
* **Faz 2 — Supabase/AI:** Şema canlı geliştirme projesine uygulandı ve Edge Function dağıtıldı. Migration henüz temiz bir boş veritabanında tekrar çalıştırılarak doğrulanmadı; RLS için iki kullanıcıyla olumsuz erişim testleri yok. Gemini çağrısı, maliyet/ücretsiz kota koşulları ve model erişimi doğrulanmadığı için henüz uçtan uca test edilmedi.
* **Faz 3 — Ekranlar:** E-posta/şifre ile temel kayıt/giriş, ürün ekleme, sahip olunan ürünleri çekme, kullanım logu ekleme ve basit rapor iskeleti var. Ürün değerlendirme sonucu kullanıcıya ayrı önizleme/onay adımıyla gösterilmiyor; fotoğraf seçilirse AI çağrısı yapılıyor, fotoğrafsız analiz akışı henüz AI'ya bağlanmıyor. Apple/Google OAuth, çıkış, silme/geri alma, kullanım logu silme ve destek formu henüz yok.
* **AI ve fiyat:** Uygulama AI tarafından tespit edilen fiyatı açık kullanıcı onayı almadan ürün kaydına uygulamamalı; mevcut ilk ekran bunun için gereken sonuç/onay akışını henüz tamamlamıyor. Gerçek AI'ya fiyat göndermeden önce ürün fiyatının ve TRY'nin kullanıcı girdisi olarak korunması test edilmeli.

### Henüz yapılmamışlar / MVP tamamlanmadan önce gerekenler

* Apple ve Google OAuth ayarları, yönlendirme URL'leri ve gerçek cihazda giriş testi.
* Test altyapısı: maliyet formülü, input doğrulama, AI yanıt şeması ve RLS çapraz kullanıcı testleri; şu anda otomatik davranış testleri yok.
* Cihazda/emülatörde ana akışların test edilmesi; hata, yüklenme, boş durum, izin reddi ve bağlantı kesintisi UX'i.
* AI çağrısı için Google AI Studio faturalandırma/kota/harcama koşullarının kullanıcı tarafından teyidi. Canlı AI çağrıları açık bütçe sınırı nedeniyle beklemede; Edge Function'ın dağıtılmış olması ücretli kullanım onayı değildir.
* Kullanım kaydını geri alma, tarih/saat dilimi davranışı, ürün ayrıntısı/düzenleme, hesap/veri silme ve destek formu.
* EAS, TestFlight, Play Internal Testing, gizlilik politikası ve mağaza hazırlıkları. Expo/mağaza hesapları veya ücretli üyelikler bağlanmadı; mağaza yayını kapsam dışı ve ayrıca onay bekler.
* `npm install` sırasında 7 orta seviyeli npm audit uyarısı raporlandı. Bağımlılıkların etkisi ayrıca incelenmeden `npm audit fix --force` çalıştırılmadı.

### Şu anki genel değerlendirme

Proje **Faz 1’in temel iskeleti** ve **Faz 2’nin backend başlangıç adımları** seviyesinde. Faz 3 için ekranların ilk taslakları mevcut, fakat kritik kullanıcı akışları tamamlanıp doğrulanmadı. Uygulama şu anda demo/MVP geliştirme başlangıcıdır; üretime veya mağazaya çıkmaya hazır değildir.

### Önerilen sonraki sıra

1. Yerel uygulamayı gerçek cihazda açıp mevcut kayıt/giriş ve navigation sorunlarını düzeltmek.
2. Ürün ekleme formunu ve AI analiz sonucunu birbirinden ayırmak; görsel olmadan manuel akışı eksiksiz yapmak; AI fiyatını kullanıcı onayına bağlamak.
3. OAuth sağlayıcılarını ve uygulama deep link'lerini yapılandırmak; gerekli hesap ekranlarını kullanıcı kendi oturumuyla açmalı.
4. RLS ve ürün/kullanım kuralları için otomatik testleri eklemek; temiz kurulum migration'ını doğrulamak.
5. Gemini ücretsiz kullanım ve harcama sınırları netleşmeden gerçek çağrı yapmamak; netleşince sınırlı test ve açık onayla doğrulamak.
6. Destek formu, veri silme ve gizlilik gereksinimlerini tamamlamak; ancak bundan sonra kapalı test build'lerine geçmek.
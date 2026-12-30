<p align="center">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/main/icons/React-Dark.svg" height="90" alt="Hata Defterim Logo" />
</p>

<h1 align="center">📚 Hata Defterim</h1>

<p align="center">
  <strong>Özel Koçluk &amp; Takip Sistemi — YKS/LGS Hata Arşivi</strong>
</p>

<p align="center">
  <a href="https://hatadefterim.vercel.app">
    <img src="https://img.shields.io/badge/Canlı_Demo-hatadefterim.vercel.app-10b981?style=for-the-badge&logo=vercel" alt="Canlı Demo" />
  </a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Supabase-Auth_%26_Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=black" alt="Supabase" />
</p>

<p align="center">
  <a href="#-proje-hakkında">Proje Hakkında</a> •
  <a href="#-özellikler">Özellikler</a> •
  <a href="#-teknoloji-yığını">Teknoloji Yığını</a> •
  <a href="#-kurulum">Kurulum</a>
</p>

---

## 🚀 Proje Hakkında

**Hata Defterim**, YKS ve LGS sürecindeki öğrencilerin denemelerde veya test kitaplarında yaptığı yanlış soruları dijitalleştirerek biriktirmelerini sağlayan bir hata arşivi ve koçluk takip uygulamasıdır.

Öğrenciler soruların fotoğrafını yükler, kırpar, sınav/ders bazında kategorize eder ve notlarını ekler. Koç (Admin) ise öğrenci klasörlerini inceleyerek performans takibi yapar ve öğrencilere özel deneme PDF'leri oluşturulmasını sağlar.

---

## ✨ Özellikler

### 🧑‍🎓 Öğrenci Paneli
* 📸 **Çoklu Soru Yükleme:** Tek seferde birden fazla soru fotoğrafı seçebilme.
* ✂️ **Akıllı Kırpma:** Yüklenen fotoğrafları soru bazlı kırparak netleştirme.
* 🏷️ **Kategorizasyon:** Sınav türü (TYT/AYT) ve ders bazlı etiketleme.
* 📝 **Soru Notları:** Sorunun altına neden yanlış yapıldığına dair not ekleyebilme.
* ✅ **Durum Takibi:** Soruyu "Çözüldü", "Tekrar Edilecek" veya "Çözülmedi" olarak işaretleme.
* 🎯 **Koçluk Kağıdı Çizimi:** Koçluk programlarını yükleyip fosforlu kalemle işaretleme.
* 📝 **Deneme Hazırlama:** Arşivden seçilen derslerle rastgele PDF test kitapçığı oluşturma.

### 🧑‍🏫 Koç (Admin) Paneli
* 👤 **Öğrenci Takibi:** Tüm öğrencileri ve çözüm istatistiklerini tek panelden görme.
* 📂 **Öğrenci Klasörleri:** Öğrencilerin soru ve koçluk arşivlerini ders bazlı ağaç yapısında inceleme.
* ✏️ **İsim Güncelleme:** Öğrenci isimlerini admin panelinden yönetme.
* 🎫 **Davet Kodu Sistemi:** Sisteme yalnızca geçerli davet koduyla kayıt olunabilmesini sağlama.

---

## 💻 Teknoloji Yığını

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,javascript,vite,supabase,tailwind,vercel&theme=dark" alt="Tech Stack" />
</p>

* **Framework:** React 19 + Vite 8
* **Veritabanı, Auth & Storage:** Supabase
* **Tasarım:** TailwindCSS
* **Mobil Paketleme:** Capacitor
* **Deployment:** Vercel

---

## 🛠️ Kurulum

### Gereksinimler
* Node.js (v20+)
* Supabase Hesabı

### Lokal Kurulum Adımları
1. Projeyi klonlayın:
   ```bash
   git clone https://github.com/alperrn/hatadefteri.git
   ```
2. Uygulama klasörüne girin:
   ```bash
   cd hatadefteri/hata-defterim
   ```
3. Paketleri kurun:
   ```bash
   npm install
   ```
4. `.env.example` dosyasını `.env` olarak kopyalayın ve kendi bilgilerinizi girin:
   ```bash
   cp .env.example .env
   ```
   ```env
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_ADMIN_EMAIL=admin@example.com
   ```
5. Geliştirme sunucusunu başlatın:
   ```bash
   npm run dev
   ```

> **Vercel Deploy Notu:** Vercel üzerinden yayınlarken `Root Directory` ayarını `hata-defterim` olarak belirleyin ve `Project Settings -> Environment Variables` bölümüne `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` ve `VITE_ADMIN_EMAIL` değişkenlerini ekleyin.

---

<p align="center">
  Developed with ❤️ by <a href="https://github.com/alperrn">Alperen Şahin</a>
</p>

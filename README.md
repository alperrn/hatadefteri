<p align="center">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/main/icons/React-Dark.svg" height="100" alt="Hata Defterim Logo" />
</p>

<h1 align="center">📚 Hata Defterim</h1>

<p align="center">
  <strong>Özel Koçluk & Takip Sistemi - YKS/LGS Hata Arşivi</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Aktif-brightgreen?style=for-the-badge&logo=vercel" alt="Vercel Status" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="License" />
  <img src="https://img.shields.io/badge/PRs-Welcome-orange?style=for-the-badge&logo=github" alt="PRs Welcome" />
</p>

<p align="center">
  <a href="#-özellikler">Özellikler</a> •
  <a href="#-teknoloji-yığını">Teknoloji Yığını</a> •
  <a href="#-kurulum">Kurulum</a> •
  <a href="#-ekran-görüntüleri">Ekran Görüntüleri</a>
</p>

---

## 🚀 Proje Hakkında

**Hata Defterim**, YKS ve LGS sürecindeki öğrencilerin denemelerde veya test kitaplarında yaptığı yanlış soruları dijitalleştirerek biriktirmelerini sağlayan, akıllı bir arşiv ve koçluk sistemidir.

Öğrenciler soruların fotoğrafını çeker, kırpar, kategorize eder ve notlarını ekler. Koç (Admin) ise öğrencinin bu klasörlerini inceleyerek performans takibi yapar ve öğrencisine özel "Hata PDF'leri" hazırlayabilir.

---

## ✨ Özellikler

### 🧑‍🎓 Öğrenci Paneli
* 📸 **Çoklu Soru Yükleme:** Tek seferde birden fazla soru fotoğrafı seçebilme.
* ✂️ **Akıllı Kırpma:** Yüklenen fotoğrafları soru bazlı kırparak netleştirme.
* 🏷️ **Kategorizasyon:** Sınav türü (TYT/AYT), Ders ve Konu bazlı etiketleme.
* 📝 **Soru Notları:** Sorunun altına neden yanlış yapıldığına dair not ekleyebilme.
* ✅ **Durum Takibi:** Soruyu "Çözüldü", "Tekrar Edilecek" veya "Çözülmedi" olarak işaretleme.
* 📱 **PWA Desteği:** Telefona uygulama gibi kurularak tam ekran çalışma.

### 🧑‍🏫 Koç (Admin) Paneli
* 👤 **Öğrenci Takibi:** Tüm öğrencileri ve soru sayılarını dashboard üzerinden görme.
* 📂 **Öğrenci Klasörleri:** Öğrencilerin soru arşivlerini ders ders açılır klasör (tree view) yapısında inceleme.
* ✏️ **İsim Güncelleme:** Yetkisiz isim değişikliklerini önlemek için öğrenci isimlerini sadece adminin değiştirebilmesi.
* 🎫 **Davet Kodu Sistemi:** Sisteme sadece geçerli kodla kayıt olunabilmesini sağlama.
* 📝 **Deneme Hazırlama:** Öğrencinin arşivinden rastgele sorularla PDF test kitapçığı oluşturma.

---

## 💻 Teknoloji Yığını

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,javascript,vite,supabase,tailwind,vercel&theme=dark" alt="Tech Stack" />
</p>

* **Framework:** React (Vite)
* **Veritabanı & Auth:** Supabase
* **Depolama (Storage):** Supabase Storage
* **Tasarım:** TailwindCSS
* **Deployment:** Vercel

---

## 📸 Ekran Görüntüleri

<p align="center">
  <i>(Buraya projenizin ekran görüntülerini veya GIF'lerini ekleyebilirsiniz)</i>
</p>

| Öğrenci Dashboard | Admin Paneli | Soru Detayı |
| :---: | :---: | :---: |
| <img src="https://via.placeholder.com/300x200?text=Ogrenci+Dashboard" width="250" /> | <img src="https://via.placeholder.com/300x200?text=Admin+Paneli" width="250" /> | <img src="https://via.placeholder.com/300x200?text=Soru+Detayi" width="250" /> |

---

## 🛠️ Kurulum

Proje Vercel üzerinde otomatik deployment (CI/CD) yapısına sahiptir. Lokalinizde çalıştırmak için:

### Gereksinimler
* Node.js (v16+)
* Supabase Hesabı

### Lokal Kurulum Adımları
1.  Projeyi klonlayın:
    ```bash
    git clone https://github.com/alperrn/hatadefteri.git
    ```
2.  Uygulama klasörüne girin:
    ```bash
    cd hatadefteri/hata-defterim
    ```
3.  Paketleri kurun:
    ```bash
    npm install
    ```
4.  `.env.example` dosyasını `.env` olarak kopyalayın ve kendi bilgilerinizi girin:
    ```bash
    cp .env.example .env
    ```
    ```env
    VITE_SUPABASE_URL=your_supabase_url
    VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
    VITE_ADMIN_EMAIL=admin@example.com
    ```
5.  Projeyi başlatın:
    ```bash
    npm run dev
    ```

> **Vercel Deploy Notu:** Vercel üzerinden yayınlarken `Project Settings -> Environment Variables` bölümüne `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` ve `VITE_ADMIN_EMAIL` değişkenlerini eklemeyi unutmayın.

---

## 📄 Lisans

Bu proje MIT Lisansı ile lisanslanmıştır. Detaylar için `LICENSE` dosyasına bakabilirsiniz.

---

<p align="center">
  Developed with ❤️ by <a href="https://github.com/thealpete">Alperen</a>
</p>

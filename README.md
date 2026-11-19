# Kişisel Portfolio Websitesi

Kişisel web sitem: Türkçe (`/`) ve İngilizce (`/en`) tek sayfa. Açılışta elle yazılmış bir WebGL2 kristal sahnesi, ardından hakkımda, seçili işler, deneyim ve iletişim bölümleri yer alır.

# İçerik

- [Kişisel Portfolio Websitesi](#kişisel-portfolio-websitesi)
- [İçerik](#i̇çerik)
  - [Kullanılan Araçlar](#kullanılan-araçlar)
  - [Özellikler](#özellikler)
  - [Kurulum ve Çalıştırma](#kurulum-ve-çalıştırma)
    - [Ön koşullar](#ön-koşullar)
    - [Kurulum](#kurulum)
    - [Uygulamayı Çalıştırma](#uygulamayı-çalıştırma)
    - [Docker](#docker)
  - [İçerik Yönetimi](#i̇çerik-yönetimi)
  - [Canlı Demo](#canlı-demo)
  - [Lisans](#lisans)

## Kullanılan Araçlar

<p align="center">
  <a href="https://astro.build/" target="_blank" rel="noreferrer"> <img src="https://cdn.simpleicons.org/astro/white" alt="astro" width="40" height="40"/> </a>
  <a href="https://www.typescriptlang.org/" target="_blank" rel="noreferrer"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" alt="typescript" width="40" height="40"/> </a>
  <a href="https://tailwindcss.com/" target="_blank" rel="noreferrer"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg" alt="tailwindcss" width="40" height="40"/> </a>
  <a href="https://pnpm.io/" target="_blank" rel="noreferrer"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/pnpm/pnpm-original.svg" alt="pnpm" width="40" height="40"/> </a>
  <a href="https://www.docker.com/" target="_blank" rel="noreferrer"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/docker/docker-original.svg" alt="docker" width="40" height="40"/> </a>
  <a href="https://nginx.org/" target="_blank" rel="noreferrer"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nginx/nginx-original.svg" alt="nginx" width="40" height="40"/> </a>
</p>

- **Astro 7:** İçerik odaklı, statik çıktı üreten web çerçevesi. Arayüz kütüphanesi (React vb.) kullanılmaz; sayfalar saf Astro bileşenleriyle yazılmıştır.
- **TypeScript:** Düz JavaScript'e derlenen yazılı bir JavaScript üst kümesi.
- **Tailwind CSS v4:** Hızlı UI geliştirme için bir yardımcı program öncelikli CSS çerçevesi.
- **WebGL2:** Açılış sahnesi kütüphane kullanılmadan elle yazılmıştır.
- **pnpm:** Paket yöneticisi.
- **Docker & nginx:** Statik çıktıyı konteyner olarak paketlemek ve sunmak için.
- **Dokploy:** Kendi sunucumda barındırma ve dağıtım için (imaj, deponun `Dockerfile` dosyasından üretilir).

## Özellikler

- **Tek sayfa, iki dil:** Türkçe `/`, İngilizce `/en`; dil bağlantıları ve `hreflang` etiketleriyle.
- **Açılış sahnesi:** Yazıyı kırarak gösteren kristaller; basılı tutunca yıldıza dönüşür, kaydırınca Seneca alıntısına geçer. Hareketi azaltma tercihi açıksa sahne yüklenmez.
- **Eski adresler:** `/about`, `/contact` ve `/portfolio` adresleri ana sayfadaki ilgili bölüme kalıcı olarak yönlendirilir.
- **SEO:** Canonical, Open Graph, JSON-LD, sitemap ve robots.txt.

## Kurulum ve Çalıştırma

Yerel bir kopyayı kurmak ve çalıştırmak için bu basit adımları izleyin.

### Ön koşullar

- Node.js (v22 veya üstü)
- [pnpm](https://pnpm.io/) (npm veya yarn kullanmayın)

### Kurulum

1.  **Depoyu klonlayın:**
    ```bash
    git clone https://github.com/metehansenyer/Personal-Site-Project.git
    ```
2.  **Proje dizinine gidin:**
    ```bash
    cd Personal-Site-Project
    ```
3.  **Bağımlılıkları yükleyin:**
    ```bash
    pnpm install
    ```

### Uygulamayı Çalıştırma

- **Geliştirme modu:**

  ```bash
  pnpm dev
  ```

  Tarayıcıda görüntülemek için [http://localhost:4321](http://localhost:4321) adresini açın.

- **Production build** (statik dosyalar `dist/` dizinine yazılır):

  ```bash
  pnpm build
  ```

- **Production build'i yerelde önizleyin:**

  ```bash
  pnpm preview
  ```

- **Kontroller** (tür denetimi, ESLint ve Prettier):

  ```bash
  pnpm check
  ```

- **Testler** (Vitest):

  ```bash
  pnpm test
  ```

### Docker

Site tamamen statik olduğu için imaj, `pnpm build` çıktısını nginx ile sunar (3000 portu):

```bash
docker build -t personal-site .
docker run --rm -p 3000:3000 personal-site
```

Tarayıcıda [http://localhost:3000](http://localhost:3000) adresini açın. Kanonik site adresi (canonical, sitemap.xml ve robots.txt dahil) `SITE_URL` build argümanıyla değiştirilebilir (`--build-arg SITE_URL=https://ornek.com`); verilmezse `https://who.metehansenyer.dev` kullanılır. Sağlık kontrolü için `/healthz` adresi `ok` döndürür. Çalışan konteyneri `bash scripts/smoke-test.sh http://127.0.0.1:3000` ile doğrulayabilirsiniz (durum kodları, eski adreslerin yönlendirmeleri, 404 sayfası, önbellek ve güvenlik başlıkları); CI aynı betiği her çalıştırmada imaj üzerinde çalıştırır.

Yayın ortamında site, Dokploy ile kendi sunucumda barındırılır: Docker imajı deponun `Dockerfile` dosyasından üretilir ve Dokploy tarafından yayınlanır.

## İçerik Yönetimi

Sayfadaki metinler TypeScript dosyalarında, her dil için ayrı ayrı tutulur:

- **Sayfa metinleri ve seçili işler:** `src/data/home.ts`
- **Deneyim:** `src/data/experience.ts`
- **Sosyal medya bağlantıları:** `src/data/socialLinks.ts`
- **404 sayfası:** `src/data/notFoundContent.ts`

## Canlı Demo

Web sitesi şu adreste yayında: [who.metehansenyer.dev](https://who.metehansenyer.dev)

## Lisans

Bu proje MIT Lisansı altında lisanslanmıştır. Ayrıntılar için [LICENSE](LICENSE) dosyasına bakın.

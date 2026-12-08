/**
 * Copy of the home page (`/` and `/en`), per language.
 * Experience lives in `experience.ts`; this file holds everything else below the hero.
 */
import type { Locale, Localized } from '@/lib/i18n'

export interface SelectedWork {
  title: Localized
  client: Localized
  /** What I did on it. */
  role: Localized
  description: Localized
  technologies: string[]
  url: string
}

export const selectedWorks: SelectedWork[] = [
  {
    title: { tr: 'Evrak Yönetim Sistemi', en: 'Document Management System' },
    client: { tr: 'KOÜ Fen Bilimleri Enstitüsü', en: 'KOU Graduate School of Sciences' },
    role: { tr: 'Frontend ve backend', en: 'Frontend and backend' },
    description: {
      tr: 'Elden dolaştırılan enstitü başvurularını dijitale taşıyan sistem. Lisansüstü öğrenciler form doldurup ek yüklüyor, belge DOCX olarak üretilip dijital onaylarla kurul kararına bağlanıyor.',
      en: 'Digitizes institute applications once carried by hand. Graduate students submit forms and attachments, the system generates a DOCX file, and approvals run online through to a board decision.',
    },
    technologies: ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'Express', 'MongoDB', 'MinIO'],
    url: 'https://fbebelge.kocaeli.edu.tr',
  },
  {
    title: { tr: 'QR Seminer Yoklama', en: 'QR Seminar Attendance' },
    client: { tr: 'KOÜ Fen Bilimleri Enstitüsü', en: 'KOU Graduate School of Sciences' },
    role: { tr: 'Frontend', en: 'Frontend' },
    description: {
      tr: 'Enstitüdeki lisansüstü seminerlerde kullanılan, katılımı QR kodla kaydeden sistem.',
      en: 'Used at the institute to record graduate seminar attendance by QR code.',
    },
    technologies: ['React', 'TypeScript', 'Vite', 'Tailwind CSS'],
    url: 'https://fbeseminersunum.kocaeli.edu.tr',
  },
  {
    title: { tr: 'Kulüp Tanıtım Sitesi', en: 'Club Website' },
    client: { tr: 'KOÜ Siyaset Felsefesi Kulübü', en: 'KOU Political Philosophy Club' },
    role: { tr: 'Freelance: tasarım ve geliştirme', en: 'Freelance: design and development' },
    description: {
      tr: 'KOÜ Siyaset Felsefesi Kulübünün tanıtım sitesi. Kulüp yönetimi site içeriğini kendi panelinden düzenliyor.',
      en: "Website for Kocaeli University's Political Philosophy Club. The club's board updates site content through its own admin panel.",
    },
    technologies: ['Next.js', 'TypeScript', 'Tailwind CSS', 'MongoDB', 'Better Auth'],
    url: 'https://kousfk.com',
  },
  {
    title: { tr: 'Kulüp Forumu', en: 'Club Forum' },
    client: { tr: 'KOÜ Siyaset Felsefesi Kulübü', en: 'KOU Political Philosophy Club' },
    role: { tr: 'Freelance: tasarım ve geliştirme', en: 'Freelance: design and development' },
    description: {
      tr: 'Kulüp üyeleri için tartışma ve kaynak paylaşım forumu. Tanıtım sitesiyle aynı görsel dili kullanıyor, KVKK ve 5651 sayılı Kanun gözetilerek kuruldu.',
      en: "A discussion and resource-sharing forum for club members, matching the main site's visual language. Built with Turkish data protection (KVKK) and internet law (Law 5651) in mind.",
    },
    technologies: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Supabase'],
    url: 'https://forum.kousfk.com',
  },
]

interface HomeCopy {
  /** `<html lang>` of the page. */
  lang: string
  description: string
  hero: {
    /** Lines of the wordmark, drawn by the scene and used as the page heading. */
    wordmark: string[]
    /**
     * Width of the widest wordmark line in em (Bricolage 800, letter-spacing -0.035em), as
     * heroScene.ts measures it. Lets the HTML wordmark match the canvas size before the scene
     * runs; re-measure with canvas `measureText` when the lines change.
     */
    wordmarkWidth: number
    label: string
    quote: string
    shatter: string
    gather: string
  }
  experience: { title: string; more: string }
  works: { title: string; visit: string }
  about: {
    title: string
    role: string
    /** Paragraphs. */
    body: string[]
    /** Core areas, shown as their own block under the text. */
    focus: { title: string; scope?: string; tools?: string[] }[]
    facts: { label: string; value: string }[]
  }
  contact: {
    title: string
    lead: string
    copy: string
    copied: string
  }
  footer: {
    top: string
    /** Link to the same page in the other language. */
    switchLabel: string
    switchLang: Locale
  }
}

export const homeCopy: Record<Locale, HomeCopy> = {
  tr: {
    lang: 'tr',
    description:
      'Metehan Şenyer. Kocaeli Üniversitesi Yazılım Mühendisliği Bölümü öğrencisiyim. Web üzerinde frontend ve backend geliştiriyorum. Seçili işlerim burada.',
    hero: {
      wordmark: ['BUYRUN', 'BENİM'],
      wordmarkWidth: 3.545,
      label: 'Giriş',
      quote: 'Yeryüzünden yıldızlara kolay bir yol yoktur.',
      shatter: 'Kristalleri kır',
      gather: 'Kristalleri yeniden topla',
    },
    experience: { title: 'Deneyim', more: 'Ayrıca' },
    works: { title: 'Seçili işler', visit: 'Siteyi aç' },
    about: {
      title: 'Hakkımda',
      role: 'Yazılım Mühendisliği Öğrencisi',
      body: [
        "2023'ten beri Kocaeli Üniversitesi Yazılım Mühendisliği Bölümünde okuyorum, Ekim 2026'dan bu yana da bütünleşik yüksek lisans programındayım. Ağırlıklı olarak web üzerinde çalışıyor, hem frontend hem backend geliştiriyorum.",
        'Kenarda duracak denemeler yerine insanların gerçekten açıp kullandığı işler çıkarmayı seviyorum. Sade kalmak, gereksiz karmaşıklık eklememek ve başladığım işi yarım bırakmamak benim için önemli prensipler.',
      ],
      focus: [
        { title: 'UI/UX Tasarımı', scope: 'Arayüz, kullanıcı deneyimi ve tasarım sistemleri' },
        { title: 'DevOps', scope: 'CI/CD hatları, otomatik test ve yayına alma' },
        { title: 'Altyapı', scope: 'Sunucu kurulumu, self-hosting ve izleme' },
      ],
      facts: [
        { label: 'Lisans', value: 'KOÜ Yazılım Mühendisliği, 2023 - Şimdi' },
        { label: 'Yüksek lisans', value: 'KOÜ, Bütünleşik Program, 2026 - Şimdi' },
        { label: 'Konum', value: 'Kocaeli' },
      ],
    },
    contact: {
      title: 'İletişim',
      lead: 'Bir iş, ortak çalışma ya da bir soru; konuşmak isterseniz buradayım.',
      copy: 'Kopyala',
      copied: 'Kopyalandı',
    },
    footer: {
      top: 'Başa dön',
      switchLabel: 'English',
      switchLang: 'en',
    },
  },
  en: {
    lang: 'en',
    description:
      'Metehan Şenyer. I study Software Engineering at Kocaeli University and build web software, frontend and backend. Experience and selected work.',
    hero: {
      wordmark: ['HERE', 'I AM'],
      wordmarkWidth: 2.192,
      label: 'Intro',
      quote: 'There is no easy way from the earth to the stars.',
      shatter: 'Shatter the crystals',
      gather: 'Gather the crystals',
    },
    experience: { title: 'Experience', more: 'Also' },
    works: { title: 'Selected work', visit: 'Visit site' },
    about: {
      title: 'About',
      role: 'Software Engineering Student',
      body: [
        "I've been studying Software Engineering at Kocaeli University since 2023, and joined the integrated master's program in October 2026. Most of my time goes into the web, across both frontend and backend.",
        "I'd rather build things people actually open and use than demos that sit on a shelf. Keeping things simple, skipping needless complexity, and finishing what I start are principles that matter to me.",
      ],
      focus: [
        { title: 'UI/UX Design', scope: 'Interfaces, user experience and design systems' },
        { title: 'DevOps', scope: 'CI/CD pipelines, automated testing and deployment' },
        { title: 'Infrastructure', scope: 'Server setup, self-hosting and monitoring' },
      ],
      facts: [
        { label: "Bachelor's", value: 'Software Engineering, KOU, 2023 - Now' },
        { label: "Master's", value: 'KOU, Integrated Program, 2026 - Now' },
        { label: 'Based in', value: 'Kocaeli, Türkiye' },
      ],
    },
    contact: {
      title: 'Contact',
      lead: 'Work, collaboration, or a question - my inbox is open.',
      copy: 'Copy',
      copied: 'Copied',
    },
    footer: {
      top: 'Back to top',
      switchLabel: 'Türkçe',
      switchLang: 'tr',
    },
  },
}

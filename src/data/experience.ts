/**
 * Work experience shown on the redesigned home page (prototype: /lab/hero).
 * Entries are ordered as they should appear. Entries without a summary are listed compactly
 * (title and dates only).
 */
import type { Localized, YearMonth } from '@/lib/i18n'

export interface ExperienceEntry {
  start: YearMonth
  /** `null` while the role is ongoing. */
  end: YearMonth | null
  organisation: Localized
  role: Localized
  summary?: Localized
  technologies?: string[]
  links?: { label: string; url: string }[]
}

export const experience: ExperienceEntry[] = [
  {
    start: { year: 2026, month: 1 },
    end: null,
    organisation: { tr: 'Freelance', en: 'Freelance' },
    role: { tr: 'Web Geliştirici', en: 'Web Developer' },
    summary: {
      tr: 'Kocaeli Üniversitesi Siyaset Felsefesi Kulübünün tanıtım sitesini ve tartışma forumunu tasarlayıp geliştirdim.',
      en: "Designed and built the main website and discussion forum for Kocaeli University's Political Philosophy Club.",
    },
    technologies: ['Next.js', 'TypeScript', 'Tailwind CSS', 'MongoDB', 'Supabase'],
    links: [
      { label: 'kousfk.com', url: 'https://kousfk.com' },
      { label: 'forum.kousfk.com', url: 'https://forum.kousfk.com' },
    ],
  },
  {
    start: { year: 2025, month: 12 },
    end: null,
    organisation: {
      tr: 'Kocaeli Üniversitesi Fen Bilimleri Enstitüsü',
      en: 'Kocaeli University Graduate School of Natural and Applied Sciences',
    },
    role: { tr: 'Yazılım Ekibi (Gönüllü)', en: 'Software Team (Volunteer)' },
    summary: {
      tr: "Önce QR Seminer Yoklama sisteminin yalnızca ön yüzünde, ardından elden yürütülen başvuruları dijitale taşıyan Evrak Yönetim Sistemi'nin ön ve arka yüzünde çalıştım. İkisi de enstitüde kullanılıyor.",
      en: 'Worked on the front end of the QR Seminar Attendance system, then on both front and back end of the Document Management System, replacing hand-carried paperwork. Both are used at the institute.',
    },
    technologies: ['React', 'TypeScript', 'Vite', 'Express', 'MongoDB', 'MinIO', 'Docker'],
    links: [
      { label: 'fbeseminersunum.kocaeli.edu.tr', url: 'https://fbeseminersunum.kocaeli.edu.tr' },
      { label: 'fbebelge.kocaeli.edu.tr', url: 'https://fbebelge.kocaeli.edu.tr' },
    ],
  },
  {
    start: { year: 2026, month: 8 },
    end: { year: 2026, month: 9 },
    organisation: { tr: 'Ritmus', en: 'Ritmus' },
    role: { tr: 'Yazılım Mühendisliği Stajyeri', en: 'Software Engineering Intern' },
    summary: {
      tr: 'Şirket içinde kullanılan web tabanlı bir yazılımın ön yüzünde React ve TypeScript ile çalıştım.',
      en: 'Worked on the front end of an internal web application using React and TypeScript.',
    },
    technologies: ['React', 'TypeScript'],
  },
  {
    start: { year: 2025, month: 9 },
    end: { year: 2026, month: 6 },
    organisation: { tr: 'KOU Yazılım Kulübü', en: 'KOU Software Club' },
    role: { tr: 'Web Geliştirme Ekibi Lideri', en: 'Web Development Team Lead' },
    summary: {
      tr: 'Kulübün web sitesini ön ve arka yüzüyle geliştirdim.',
      en: "Built both the front end and back end of the club's website.",
    },
    technologies: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Express', 'MongoDB'],
    links: [{ label: 'kouseng.com', url: 'https://kouseng.com' }],
  },
  {
    start: { year: 2024, month: 10 },
    end: { year: 2025, month: 9 },
    organisation: { tr: 'KOU Yazılım Kulübü', en: 'KOU Software Club' },
    role: { tr: 'Ar-Ge Lideri', en: 'R&D Lead' },
  },
  {
    start: { year: 2025, month: 1 },
    end: { year: 2026, month: 10 },
    organisation: {
      tr: 'Yücel Boru Fen Lisesi Mezunlar Derneği',
      en: 'Yücel Boru Science High School Alumni Association',
    },
    role: {
      tr: 'Halkla İlişkiler Komitesi (Gönüllü)',
      en: 'Public Relations Committee (Volunteer)',
    },
  },
]

/**
 * Work experience shown on the redesigned home page (prototype: /lab/hero).
 * Entries are ordered as they should appear.
 */
export interface ExperienceEntry {
  period: string
  organisation: string
  role: string
  summary?: string
  technologies?: string[]
  links?: { label: string; url: string }[]
}

export const experience: ExperienceEntry[] = [
  {
    period: 'Oca 2026 – Devam ediyor',
    organisation: 'Freelance',
    role: 'Web Geliştirici',
    summary:
      'Kocaeli Üniversitesi Siyaset Felsefesi Kulübü için tanıtım sitesini ve forumunu geliştirdim.',
    technologies: ['Next.js', 'TypeScript', 'Tailwind CSS', 'MongoDB', 'Supabase'],
    links: [
      { label: 'kousfk.com', url: 'https://kousfk.com' },
      { label: 'forum.kousfk.com', url: 'https://forum.kousfk.com' },
    ],
  },
  {
    period: 'Ara 2025 – Devam ediyor',
    organisation: 'Kocaeli Üniversitesi Fen Bilimleri Enstitüsü',
    role: 'Yazılım Ekibi Üyesi (Gönüllü)',
    summary:
      'QR Seminer Yoklama sisteminin ön yüzünde, ardından evrak başvurularını dijitalleştiren Evrak Yönetim Sisteminin ön ve arka yüzünde görev aldım.',
    technologies: ['React', 'TypeScript', 'Vite', 'Express', 'MongoDB', 'MinIO', 'Docker'],
    links: [
      { label: 'fbeseminersunum.kocaeli.edu.tr', url: 'https://fbeseminersunum.kocaeli.edu.tr' },
      { label: 'fbebelge.kocaeli.edu.tr', url: 'https://fbebelge.kocaeli.edu.tr' },
    ],
  },
  {
    period: 'Ağu 2026 – Eyl 2026',
    organisation: 'Ritmus',
    role: 'Yazılım Mühendisliği Stajyeri',
    summary: 'Şirket içinde kullanılan web tabanlı bir yazılımın ön yüzünü geliştirdim.',
    technologies: ['React', 'TypeScript'],
  },
  {
    period: 'Eyl 2025 – Haz 2026',
    organisation: 'KOU Yazılım Kulübü',
    role: 'Web Geliştirme Ekibi Lideri',
    summary: 'Kulübün web sitesinin ön ve arka yüzünü geliştirdim.',
    technologies: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Express', 'MongoDB'],
    links: [{ label: 'kouseng.com', url: 'https://kouseng.com' }],
  },
  {
    period: 'Eki 2024 – Eyl 2025',
    organisation: 'KOU Yazılım Kulübü',
    role: 'AR-GE Lideri',
  },
  {
    period: 'Oca 2025 – Eki 2026',
    organisation: 'Yücel Boru Fen Lisesi Mezunlar Derneği',
    role: 'Halkla İlişkiler Komitesi Üyesi (Gönüllü)',
  },
]

/**
 * Social profiles: the contact section lists them and the JSON-LD Person block uses every URL
 * as `sameAs`.
 */
export interface SocialLink {
  name: string
  url: string
}

export const socialLinks: SocialLink[] = [
  { name: 'LinkedIn', url: 'https://www.linkedin.com/in/metehansenyer/' },
  { name: 'GitHub', url: 'https://github.com/metehansenyer' },
]

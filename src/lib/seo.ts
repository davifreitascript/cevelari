export const SITE_URL = 'https://celevari.com.br'
export const SITE_NAME = 'Celevari'
export const HOME_DESCRIPTION = 'Celevari é um espaço para celebrar formaturas e conquistas. Entre ou crie sua conta para acessar a plataforma.'

export const WEBSITE = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL + '/',
  inLanguage: 'pt-BR',
}

const documents: Record<string, { title: string; description: string }> = {
  '/termos-de-uso': {
    title: 'Termos de Uso | Celevari',
    description: 'Consulte os Termos de Uso da Celevari e as regras de acesso e utilização da plataforma.',
  },
  '/politica-de-privacidade': {
    title: 'Política de Privacidade | Celevari',
    description: 'Conheça a Política de Privacidade da Celevari e como os dados pessoais são tratados na plataforma.',
  },
}

export function seoForPath(pathname: string, authenticated = false) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const home = path === '/' && !authenticated
  const legal = Object.hasOwn(documents, path) ? documents[path] : undefined
  const indexable = home || !!legal
  return {
    title: legal?.title ?? SITE_NAME,
    description: legal?.description ?? HOME_DESCRIPTION,
    robots: indexable ? 'index, follow' : 'noindex, nofollow',
    canonical: indexable ? SITE_URL + path : null,
    website: home ? WEBSITE : null,
  }
}

export function applySeo(pathname: string, authenticated: boolean) {
  const seo = seoForPath(pathname, authenticated)
  // Substitui os metadados do HTML estático sem duplicá-los na navegação SPA.
  document.querySelectorAll('[data-celevari-seo]').forEach(el => el.remove())
  document.title = seo.title
  function meta(attribute: 'name' | 'property', key: string, content: string) {
    const el = document.createElement('meta')
    el.setAttribute(attribute, key)
    el.content = content
    el.dataset.celevariSeo = ''
    document.head.appendChild(el)
  }
  meta('name', 'description', seo.description)
  meta('name', 'robots', seo.robots)
  if (!seo.canonical) return
  const link = document.createElement('link')
  link.rel = 'canonical'
  link.href = seo.canonical
  link.dataset.celevariSeo = ''
  document.head.appendChild(link)
  meta('property', 'og:type', 'website')
  meta('property', 'og:site_name', SITE_NAME)
  meta('property', 'og:locale', 'pt_BR')
  meta('property', 'og:title', seo.title)
  meta('property', 'og:description', seo.description)
  meta('property', 'og:url', seo.canonical)
  meta('name', 'twitter:card', 'summary')
  meta('name', 'twitter:title', seo.title)
  meta('name', 'twitter:description', seo.description)
  if (seo.website) {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.celevariSeo = ''
    script.textContent = JSON.stringify(seo.website)
    document.head.appendChild(script)
  }
}

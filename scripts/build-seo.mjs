// Gera HTML específico por URL, inclusive sem executar JavaScript.
// O fallback servido às rotas privadas é sempre noindex.
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { seoForPath, SITE_NAME, HOME_DESCRIPTION } from '../src/lib/seo.ts'

const dir = resolve('dist')
const template = await readFile(resolve(dir, 'index.html'), 'utf8')
const escape = str => str.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const meta = (attribute, name, content) => `<meta data-celevari-seo ${attribute}="${name}" content="${escape(content)}" />`

function render(path) {
  const seo = seoForPath(path)
  const tags = [
    meta('name', 'description', seo.description),
    meta('name', 'robots', seo.robots),
  ]
  if (seo.canonical) {
    tags.push(
      `<link data-celevari-seo rel="canonical" href="${seo.canonical}" />`,
      meta('property', 'og:type', 'website'),
      meta('property', 'og:site_name', SITE_NAME),
      meta('property', 'og:locale', 'pt_BR'),
      meta('property', 'og:title', seo.title),
      meta('property', 'og:description', seo.description),
      meta('property', 'og:url', seo.canonical),
      meta('name', 'twitter:card', 'summary'),
      meta('name', 'twitter:title', seo.title),
      meta('name', 'twitter:description', seo.description),
    )
  }
  if (seo.website) tags.push(`<script data-celevari-seo type="application/ld+json">${JSON.stringify(seo.website)}</script>`)
  const html = template
    .replace(/<meta\b[^>]*\bdata-celevari-seo\b[^>]*>/g, '')
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(seo.title)}</title>\n    ${tags.join('\n    ')}`)
  if (!seo.website) return html
  // Conteúdo público real, também disponível sem JS; nenhum dado de conta ou formando.
  return html.replace('<div id="root"></div>', `<div id="root"><main class="cv-login cv-home-access"><header class="cv-login-header"><span></span><span class="cv-login-brand">Celevari.</span><span></span></header><div class="cv-login-stage"><section class="cv-login-card"><div class="cv-login-intro"><h1>Celevari</h1><p>${escape(HOME_DESCRIPTION)}</p></div><div class="cv-login-content"><div class="cv-login-form"><a class="cv-login-submit" href="/login?retorno=%2F">Acessar minha conta</a><a class="cv-login-secondary" href="/criar-conta">Criar conta</a></div><p class="cv-login-register"><a class="cv-login-link" href="/termos-de-uso">Termos de Uso</a> · <a class="cv-login-link" href="/politica-de-privacidade">Política de Privacidade</a></p></div></section></div></main></div>`)
}
for (const [file, path] of [['index.html', '/'], ['private.html', '/admin'], ['termos-de-uso.html', '/termos-de-uso'], ['politica-de-privacidade.html', '/politica-de-privacidade']]) {
  await writeFile(resolve(dir, file), render(path))
}
console.log('SEO: HTML público e fallback privado gerados.')

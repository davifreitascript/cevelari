import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nomePerfil, iniciaisPerfil, fotoPerfil } from '../src/lib/perfilPainel.ts'

test('nome e iniciais priorizam o cadastro e têm alternativa para contas sem metadados', () => {
  assert.equal(nomePerfil('  João   Silva ', { name: 'Outro' }, 'joao@example.com', 'formando'), 'João Silva')
  assert.equal(nomePerfil(null, { full_name: 'Ana Costa' }, 'ana@example.com', 'admin'), 'Ana Costa')
  assert.equal(nomePerfil(null, { name: 123 }, 'admin@example.com', 'admin'), 'admin')
  assert.equal(nomePerfil(null, undefined, null, 'formando'), 'Formando')
  assert.equal(iniciaisPerfil('Érica dos Santos'), 'ÉS')
  assert.equal(iniciaisPerfil(''), '?')
})

test('avatar só aceita HTTPS de armazenamento de fotos próprio ou Google', () => {
  const bucket = 'https://projeto.supabase.co/storage/v1/object/public/formandos/'
  assert.equal(fotoPerfil(bucket + 'foto.jpg', bucket), bucket + 'foto.jpg')
  assert.equal(fotoPerfil('https://lh3.googleusercontent.com/a/foto'), 'https://lh3.googleusercontent.com/a/foto')
  for (const url of ['javascript:alert(1)', 'data:image/svg+xml,test', 'http://lh3.googleusercontent.com/a/foto', 'https://lh3.googleusercontent.com.evil.test/a', 'https://example.com/foto.jpg', 'https://projeto.supabase.co/storage/v1/object/public/formandos-outro/foto.jpg', 'https://x:y@lh3.googleusercontent.com/a']) {
    assert.equal(fotoPerfil(url, bucket), undefined)
  }
})

test('menu de perfil usa somente identidade da sessão e navegação já protegida', () => {
  const sidebar = readFileSync(new URL('../src/components/PainelSidebar.tsx', import.meta.url), 'utf8')
  const menu = readFileSync(new URL('../src/components/MenuPerfilPainel.tsx', import.meta.url), 'utf8')
  assert.match(sidebar, /area === 'formando' && isFormando && usuario \? formandoId : null/)
  assert.match(sidebar, /\.select\('nome,foto_url'\)\.eq\('id', idPerfil\)/)
  assert.match(sidebar, /dadosPerfil\?\.chave === chavePerfil/)
  assert.match(menu, /aria-expanded=\{aberto\} aria-controls=\{id\}/)
  assert.match(menu, /hidden=\{!aberto\}/)
  assert.match(menu, /'\/admin\/seguranca' : '\/formando\/seguranca'/)
  assert.match(menu, /e\.key === 'Escape'/)
  assert.match(menu, /disabled=\{saindo\}/)
})

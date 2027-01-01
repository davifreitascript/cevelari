import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nomePerfil, iniciaisPerfil, fotoPerfil, escolherAvatarOficial } from '../src/lib/perfilPainel.ts'

test('nome e iniciais priorizam o cadastro e têm alternativa para contas sem metadados', () => {
  assert.equal(nomePerfil('  João   Silva ', { name: 'Outro' }, 'joao@example.com', 'formando'), 'João Silva')
  assert.equal(nomePerfil(null, { full_name: 'Ana Costa' }, 'ana@example.com', 'admin'), 'Ana Costa')
  assert.equal(nomePerfil(null, { name: 123 }, 'admin@example.com', 'admin'), 'admin')
  assert.equal(nomePerfil(null, undefined, null, 'formando'), 'Formando')
  assert.equal(iniciaisPerfil('Érica dos Santos'), 'ÉS')
  assert.equal(iniciaisPerfil(''), '?')
})

test('avatar só aceita HTTPS de armazenamento de fotos próprio', () => {
  const bucket = 'https://projeto.supabase.co/storage/v1/object/public/formandos/'
  assert.equal(fotoPerfil(bucket + 'foto.jpg', bucket), bucket + 'foto.jpg')
  assert.equal(fotoPerfil('https://lh3.googleusercontent.com/a/foto'), undefined)
  for (const url of ['javascript:alert(1)', 'data:image/svg+xml,test', 'http://lh3.googleusercontent.com/a/foto', 'https://lh3.googleusercontent.com.evil.test/a', 'https://example.com/foto.jpg', 'https://projeto.supabase.co/storage/v1/object/public/formandos-outro/foto.jpg', 'https://x:y@lh3.googleusercontent.com/a']) {
    assert.equal(fotoPerfil(url, bucket), undefined)
  }
})

test('menu de perfil usa somente identidade da sessão e navegação já protegida', () => {
  const sidebar = readFileSync(new URL('../src/components/PainelSidebar.tsx', import.meta.url), 'utf8')
  const menu = readFileSync(new URL('../src/components/MenuPerfilPainel.tsx', import.meta.url), 'utf8')
  assert.match(sidebar, /useAvatarConta\(\)/)
  assert.match(sidebar, /foto: avatar\.foto/)
  assert.doesNotMatch(sidebar, /avatar_url|metadata\?\.picture/)
  assert.match(menu, /aria-expanded=\{aberto\} aria-controls=\{id\}/)
  assert.match(menu, /hidden=\{!aberto\}/)
  assert.match(sidebar, /const rotaSeguranca = `\/\$\{area\}\/seguranca`/)
  assert.match(sidebar, /titulo: 'Segurança', rota: rotaSeguranca/)
  assert.doesNotMatch(menu, /Segurança|Ver site|NavLink/)
  assert.match(menu, /e\.key === 'Escape'/)
  assert.match(menu, /disabled=\{saindo\}/)
})

test('foto oficial prevalece; falha de referência não recupera a foto antiga',()=>{
 const bucket='https://projeto.supabase.co/storage/v1/object/public/formandos/'
 const legado=bucket+'foto.jpg'
 const gerar=p=>p==='aprovado'?'https://projeto.supabase.co/storage/v1/object/public/perfis-formandos/aprovado.jpg':null
 assert.equal(escolherAvatarOficial('aprovado',legado,bucket,gerar),gerar('aprovado'))
 assert.equal(escolherAvatarOficial('inválido',legado,bucket,gerar),null)
 assert.equal(escolherAvatarOficial(null,legado,bucket,gerar),legado)
 assert.equal(escolherAvatarOficial(null,'https://lh3.googleusercontent.com/a/foto',bucket,gerar),null)
 assert.equal(escolherAvatarOficial(null,null,bucket,gerar),null)
})

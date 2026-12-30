import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ler = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('perfil permanece na rota autenticada e edição no painel aprovado',()=>{
  const app=ler('src/App.tsx')
  assert.ok(app.indexOf('path="/formandos/:id"')>app.indexOf('<Route element={<SiteRoute />}'))
  assert.ok(app.indexOf('path="/formandos/:id"')<app.indexOf('Documentos legais e convite'))
  assert.match(ler('src/pages/FormandoDashboard.tsx'),/EditorPerfilFormando/)
})
test('storage privado, escrita autorizada e caminhos próprios',()=>{
  const sql=ler('supabase/production-staging/perfis_formandos.sql')
  assert.match(sql,/enable row level security/)
  assert.match(sql,/revoke all on public\.perfis_formandos from public, anon, authenticated/)
  assert.match(sql,/perfil_edicao[\s\S]+using[\s\S]+with check/)
  assert.match(sql,/'perfis-formandos','perfis-formandos',false,5242880/)
  assert.match(sql,/perfil_bloquear_upload_direto[\s\S]+as restrictive/)
  assert.match(sql,/perfil_imagem_anon/)
  assert.match(sql,/perfil_avatar_proprio/)
  assert.match(sql,/perfil_capa_propria/)
  assert.match(ler('src/components/ImagemProtegida.tsx'),/formandos\|presentes\|perfis-formandos/)
  assert.match(ler('supabase/functions/upload-imagem-seguro/index.ts'),/bucket==="presentes"\|\|bucket==="perfis-formandos"/)
})
test('ação de presentes aponta para o formando selecionado',()=>{
  assert.match(ler('src/pages/PerfilFormando.tsx'),/\/presentes\?formando=/)
  assert.match(ler('src/pages/Presentes.tsx'),/new URLSearchParams\(window.location.search\).get\('formando'\)/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const page = read('src/pages/AdminFormandos.tsx')
const css = read('src/styles/admin-formandos.css')

test('interface de formandos mantém os quatro filtros, pesquisa, ordenação e paginação', () => {
  for (const status of ['todos','publicados','ocultos','arquivados']) {
    assert.ok(page.includes("valor: '" + status + "'"))
  }
  assert.match(page,/aria-pressed=\{filtro === item\.valor\}/)
  assert.match(page,/setFiltro\(item\.valor\); setPagina\(1\)/)
  assert.match(page,/aria-label="Buscar por nome ou curso"/)
  assert.match(page,/aria-label="Ordenar formandos"/)
  assert.match(page,/setPagina\(paginaAtual [+-] 1\)/)
  assert.match(page,/aria-live="polite"/)
})

test('lista responsiva usa uma única representação dos registros e ações acessíveis', () => {
  assert.equal((page.match(/visiveis\.map\(/g) ?? []).length,1)
  assert.match(page,/data-status=\{f\.arquivado_em \? 'arquivado' : f\.publicado \? 'publicado' : 'oculto'\}/)
  assert.match(page,/f\.arquivado_em \? <span className="cv-af-archived">Histórico preservado/)
  assert.match(css,/container: formandos \/ inline-size/)
  assert.match(css,/@container formandos \(min-width: 40rem\)/)
  assert.match(css,/grid-template-areas:"identity status" "date date" "actions actions"/)
  assert.match(css,/\.cv-admin-formandos \.cv-af-action \{[^}]*min-height:44px/)
  assert.match(css,/html\[data-theme="light"\] \.cv-admin-formandos/)
})

test('modernização mantém operações e salvaguardas da gestão', () => {
  assert.match(page,/onSubmit=\{salvarFormando\}/)
  assert.match(page,/onClick=\{\(\) => iniciarEdicao\(f\)\}/)
  assert.match(page,/onClick=\{\(\) => alterarPublicacao\(f\)\}/)
  assert.match(page,/onClick=\{\(\) => arquivarFormando\(f\)\}/)
  assert.match(page,/window\.confirm\(/)
  assert.match(page,/supabase\.rpc\('arquivar_formando'/)
  assert.match(page,/uploadImagemSeguro\('formandos', fotoArquivo\)/)
  assert.match(page,/\.is\('arquivado_em', null\)/)
})

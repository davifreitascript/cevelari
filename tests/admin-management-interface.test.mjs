import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const page = name => read('src/pages/' + name + '.tsx')
const css = read('src/styles/admin-management.css')
test('quatro áreas adotam o padrão compacto com atualização acessível', () => {
  for (const name of ['AdminDashboard','AdminSolicitacoesCadastro','AdminLinksCadastro','AdminAtendimentos']) {
    const src = page(name)
    assert.match(src, /cv-admin-management/)
    assert.match(src, /cv-am-header/)
    assert.match(src, /cv-am-icon cv-am-refresh/)
    assert.match(src, /aria-label="Atualizar(?: atendimentos)?"/)
  }
  assert.match(css, /container: management \/ inline-size/)
  assert.match(css, /min-height:44px; width:44px/)
  assert.match(css, /html\[data-theme="light"\]/)
  assert.match(css, /prefers-reduced-motion:reduce/)
})
test('solicitações mantêm filtro, decisão confirmada e paginação', () => {
  const src = page('AdminSolicitacoesCadastro')
  assert.match(src, /aria-pressed=\{filtro === status\}/)
  assert.match(src, /setFiltro\(status\); setPagina\(0\)/)
  assert.match(src, /window\.confirm\(mensagem\)/)
  assert.match(src, /rpc\('decidir_solicitacao_cadastro_formando'/)
  assert.match(src, /total > porPagina/)
})
test('links e atendimento mantêm indicadores interativos e operações', () => {
  const links = page('AdminLinksCadastro')
  assert.match(links,/aria-pressed=\{filtro === status\}/)
  assert.match(links,/functions\.invoke\('gerar-link-cadastro'/)
  assert.match(links,/onClick=\{confirmarExclusao\}/)
  assert.match(links,/role="progressbar"/)
  const atendimento = page('AdminAtendimentos')
  assert.match(atendimento,/aria-pressed=\{filtroStatus === status\}/)
  assert.match(atendimento,/aria-pressed=\{filtroNotificacao === situacao\}/)
  assert.match(atendimento,/open=\{listaAberta\}/)
  assert.match(atendimento,/\.eq\('atualizado_em', selecionado\.atualizado_em\)/)
  assert.match(atendimento,/não confirmação de entrega/)
})
test('revisão Pix deixa visão geral e permanece na central de pagamentos com MFA', () => {
  assert.doesNotMatch(page('AdminDashboard'), /AdminRevisoesPix|Revisão de contribuições Pix/)
  const pagamentos = page('AdminPagamentos')
  assert.match(pagamentos, /<AdminRevisoesPix \/>/)
  assert.match(pagamentos, /mfaConfigurado&&mfaVerificado\?<Central/)
  const revisoes = read('src/components/AdminRevisoesPix.tsx')
  assert.match(revisoes, /mfaVerificado && session/)
  assert.match(revisoes, /cancelar_registro_pix_direto_admin/)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { historicoChangelog } from '../src/data/changelog.ts'
import { avisoAtual, avisoQuantidade, cadastroNotificacao, chaveLeitura, lerIds, marcarIds, novidadesPublicas, LIMITE_LEITURAS, LIMITE_NOVIDADES } from '../src/lib/centralNotificacoes.ts'

test('novidades públicas têm identificadores estáveis e destino para o changelog', () => {
  const lista = novidadesPublicas(historicoChangelog)
  assert.equal(lista.length, LIMITE_NOVIDADES)
  assert.equal(new Set(lista.map(n => n.id)).size, lista.length)
  assert.ok(lista.every(n => n.destino === '/changelog' && n.tipo === 'novidade'))
  assert.equal(novidadesPublicas([{date:'2000-01-01',items:[]}]).length, 0)
})

test('manutenção aparece apenas enquanto ativa e nova atualização muda a identidade', () => {
  const aviso = { ativo:true, mensagem:'Manutenção', previsao_fim:null, atualizado_em:'2026-12-21T20:00:00Z' }
  assert.deepEqual(avisoAtual({...aviso,ativo:false}), [])
  assert.notEqual(avisoAtual(aviso)[0].id, avisoAtual({...aviso,atualizado_em:'2026-12-21T20:01:00Z'})[0].id)
})

test('preferências de leitura ficam isoladas por conta e rejeitam armazenamento inválido', () => {
  assert.notEqual(chaveLeitura(null), chaveLeitura('conta-a'))
  assert.notEqual(chaveLeitura('conta-a'), chaveLeitura('conta-b'))
  assert.deepEqual(lerIds('invalid'), [])
  assert.deepEqual(lerIds('{"x":1}'), [])
  assert.deepEqual(lerIds('["a","a",null,4,"b"]'), ['a','b'])
  assert.deepEqual(marcarIds(['a','b'], ['a','c']), ['b','a','c'])
  assert.equal(marcarIds([],Array.from({length:200},(_,i)=>String(i))).length,LIMITE_LEITURAS)
})

test('avisos privados refletem somente estados comprovados e não alegam pagamento efetuado', () => {
  assert.deepEqual(cadastroNotificacao('aprovado', null, false), [])
  assert.equal(cadastroNotificacao('aprovado', null, true)[0].destino,'/formando/painel')
  assert.equal(cadastroNotificacao('pendente',null,false)[0].destino,'/criar-conta')
  assert.deepEqual(avisoQuantidade('pix','pix',0,'Pix','{n}','/formando/presentes'),[])
  assert.deepEqual(avisoQuantidade('pix','pix','2','Pix','{n}','/formando/presentes'),[])
  assert.equal(avisoQuantidade('pix','pix',2,'Pix','{n} pendentes','/formando/presentes')[0].descricao,'2 pendentes')
})

test('provedor consulta cadastro por identidade, exige MFA para Pix/admin e oculta resposta de outro escopo', () => {
  const src = readFileSync(new URL('../src/context/CentralNotificacoesProvider.tsx', import.meta.url),'utf8')
  assert.match(src,/const admin = pronto && auth.isAdmin && auth.mfaVerificado/)
  assert.match(src,/const pix = formando && auth.mfaVerificado/)
  assert.match(src,/\.eq\('auth_user_id', uid!\)/)
  assert.match(src,/privadas\?\.escopo === escopo/)
  assert.match(src,/abortar\.abort\(\)/)
  assert.match(src,/if \(!uid \|\| !escopo/)
  assert.match(src,/localStorage\.setItem\(chave, JSON.stringify\(novas\)\)/)
  assert.doesNotMatch(src,/service_role/)
})

test('central usa diálogo acessível, não marca automaticamente e preserva acesso ao changelog', () => {
  const src = readFileSync(new URL('../src/components/CentralNotificacoes.tsx', import.meta.url),'utf8')
  assert.match(src,/elemento\.showModal\(\)/)
  assert.match(src,/aria-haspopup="dialog"/)
  assert.match(src,/aria-pressed=\{somenteNovas\}/)
  assert.match(src,/onClick=\{\(\) => marcar\(novas\.map/)
  assert.match(src,/to="\/changelog"/)
  const css = readFileSync(new URL('../src/styles/central-notificacoes.css', import.meta.url),'utf8')
  assert.match(css,/prefers-reduced-motion:no-preference/)
  assert.match(css,/data-theme="light"/)
})

test('atalho de conta público usa somente o ícone, preservando rota e rótulo acessível', () => {
  const header = readFileSync(new URL('../src/components/Header.tsx', import.meta.url), 'utf8')
  assert.match(header, /<Link to="\/login" className="cv-header-conta" aria-label="Entrar" data-tooltip="Entrar">\s*<AvatarContaHeader\s*\/>\s*<\/Link>/)
  assert.match(header, /session \? \(\s*<MenuContaHeader/)
  assert.doesNotMatch(header, /<span>\{conta.label\}<\/span>/)
})

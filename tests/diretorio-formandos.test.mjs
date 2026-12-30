import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { filtrarFormandos, recortarPagina, ITENS_POR_PAGINA } from '../src/lib/diretorioFormandos.ts'
test('100 formandos, páginas sem duplicidade nem perdas',()=>{
 const formandos=Array.from({length:100},(_,i)=>({id:i,nome:'Pessoa '+i,curso:'Curso'}))
 const total=recortarPagina(formandos,1).totalPaginas
 assert.equal(total,7)
 assert.equal(ITENS_POR_PAGINA,15)
 const todos=Array.from({length:total},(_,i)=>recortarPagina(formandos,i+1).itens).flat()
 assert.deepEqual(todos,formandos)
 assert.equal(recortarPagina(formandos,99).atual,7)
 assert.equal(recortarPagina([],5).itens.length,0)
})
test('pesquisa por nome e curso, sem distinção de acentos e maiúsculas',()=>{
 const dados=[{nome:'João Silva',curso:'Engenharia de Software'},{nome:'Maria',curso:'Fisioterapia'}]
 assert.deepEqual(filtrarFormandos(dados,'JOAO software'),[dados[0]])
 assert.deepEqual(filtrarFormandos(dados,'fisioterapia'),[dados[1]])
 assert.deepEqual(filtrarFormandos(dados,'   '),dados)
})
test('lista leve: apenas fotos e bios da página, link para perfil, sem banner nem dados privados',()=>{
 const pagina=readFileSync(new URL('../src/pages/Formandos.tsx',import.meta.url),'utf8')
 assert.match(pagina,/\.range\(inicio, inicio\+LOTE_DIRETORIO-1\)/)
 assert.match(pagina,/\.select\('formando_id,avatar_path,bio'\)\.in\('formando_id',ids\)/)
 assert.match(pagina,/to=\{'\/formandos\/' \+ f.id\}/)
 assert.match(pagina,/>Acessar<\/Link>/)
 assert.doesNotMatch(pagina,/CartaoPerfilFormando|capa_path|nascimento|>Seguir</)
})

test('botão Acessar centralizado verticalmente em cada linha, com altura uniforme',()=>{
 const css=readFileSync(new URL('../src/styles/diretorio-formandos.css',import.meta.url),'utf8')
 const regra=css.match(/\.cv-diretorio-acessar\s*\{([^}]+)\}/)?.[1]??''
 assert.match(regra,/align-self:center/)
 assert.match(regra,/height:40px; min-height:40px/)
 assert.match(regra,/margin:0/)
 assert.doesNotMatch(css,/\.cv-diretorio-acessar\s*\{[^}]*margin-top:/)
})

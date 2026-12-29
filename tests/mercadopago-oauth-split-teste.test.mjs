import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { prepararAutorizacaoSplitTeste, validarTokenVendedorTeste } from '../supabase/functions/_shared/mercadopago-oauth-split-teste.ts'

test('prepara autorização PKCE exclusiva para o projeto isolado', async () => {
  const p = await prepararAutorizacaoSplitTeste('https://lutsejvjiinjvzgrjtrw.supabase.co', '7117500262932608')
  const url = new URL(p.url)
  assert.equal(url.hostname, 'auth.mercadopago.com.br')
  assert.equal(url.searchParams.get('state'), p.estado)
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(url.searchParams.get('code_challenge'), createHash('sha256').update(p.verificador).digest('base64url'))
  assert.equal(url.searchParams.has('code_verifier'), false)
  assert.match(p.verificador, /^[A-Za-z0-9_-]{43}$/)
  const outra = await prepararAutorizacaoSplitTeste('https://lutsejvjiinjvzgrjtrw.supabase.co', '7117500262932608')
  assert.notEqual(p.estado, outra.estado)
  assert.notEqual(p.verificador, outra.verificador)
  await assert.rejects(prepararAutorizacaoSplitTeste('https://gspxzzwlpbubbzhxhfpi.supabase.co', '7117500262932608'))
  await assert.rejects(prepararAutorizacaoSplitTeste('https://lutsejvjiinjvzgrjtrw.supabase.co', 'inválido'))
})

test('aceita somente token de teste para o vendedor esperado', () => {
  const token = {live_mode:false,user_id:123,access_token:'TEST-ficticio',refresh_token:'ficticio',expires_in:3600}
  assert.equal(validarTokenVendedorTeste(token,'123'), true)
  const semFlag = {...token}
  delete semFlag.live_mode
  assert.equal(validarTokenVendedorTeste(semFlag,'123'), true)
  for (const diferente of [{live_mode:true}, {live_mode:null}, {user_id:124}, {access_token:''},
    {access_token:'APP_USR-ficticio'}, {access_token:'TEST-'}, {refresh_token:''}, {expires_in:0}, {expires_in:3.5}]) {
    assert.equal(validarTokenVendedorTeste({...token,...diferente},'123'), false)
  }
  assert.equal(validarTokenVendedorTeste(null,'123'), false)
})

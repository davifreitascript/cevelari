import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatarChavePix as formatar, normalizarChavePix as normalizar, validarChavePix as validar, CIDADE_OPERACAO_PIX } from '../src/lib/chavePix.ts'
import { enquadramento, ajusteInicial } from '../src/lib/recorteFoto.ts'

test('CPF e CNPJ recebem pontuação e são normalizados com validação de dígitos', () => {
  assert.equal(formatar('cpf', '52998224725'), '529.982.247-25')
  assert.equal(formatar('cpf', '5299'), '529.9')
  assert.equal(formatar('cnpj', '11222333000181'), '11.222.333/0001-81')
  assert.equal(normalizar('cpf', '529.982.247-25'), '52998224725')
  assert.equal(validar('cpf', '52998224725'), true)
  assert.equal(validar('cpf', '11111111111'), false)
  assert.equal(validar('cnpj', '11222333000181'), true)
  assert.equal(validar('cnpj', '11222333000182'), false)
})
test('telefone aceita digitação local e colagem internacional sem confundir DDD 55', () => {
  assert.equal(formatar('telefone', '11987654321'), '(11) 98765-4321')
  assert.equal(formatar('telefone', '1134567890'), '(11) 3456-7890')
  assert.equal(formatar('telefone', '+55 11 98765-4321'), '+55 (11) 98765-4321')
  assert.equal(formatar('telefone', '5511987654321'), '+55 (11) 98765-4321')
  assert.equal(normalizar('telefone', '(55) 98765-4321'), '+5555987654321')
  assert.equal(normalizar('telefone', '+55 (11) 98765-4321'), '+5511987654321')
  assert.equal(validar('telefone', normalizar('telefone', '(55) 98765-43210')), false)
  assert.equal(validar('telefone', normalizar('telefone', '(11) 98765-4321')), true)
})
test('chave aleatória ganha hífens; e-mail permanece intacto durante digitação', () => {
  const uuid = '123e4567-e12b-12d1-a456-426655440000'
  assert.equal(formatar('aleatoria', uuid.replaceAll('-', '').toUpperCase()), uuid)
  assert.equal(validar('aleatoria', normalizar('aleatoria', uuid)), true)
  assert.equal(formatar('email', 'Nome+123@Exemplo.com'), 'Nome+123@Exemplo.com')
  assert.equal(normalizar('email', 'Nome+123@Exemplo.com'), 'nome+123@exemplo.com')
  assert.equal(validar('email', 'nome+123@exemplo.com'), true)
  assert.equal(validar('email', 'nome@exemplo'), false)
  assert.equal(validar('aleatoria', normalizar('aleatoria', uuid + '0')), false)
})
test('valores inválidos ou longos não são truncados em outras chaves', () => {
  assert.equal(validar('cpf', normalizar('cpf', formatar('cpf', '529982247257'))), false)
  assert.equal(validar('cpf', normalizar('cpf', formatar('cpf', '52998224725z'))), false)
  assert.equal(validar('telefone', normalizar('telefone', formatar('telefone', '(11) 98765-43210'))), false)
  assert.equal(CIDADE_OPERACAO_PIX, 'SALVADOR')
})
test('recorte 4:5 centralizado e zoom respeitam limites da imagem', () => {
  assert.deepEqual(enquadramento(1000, 1000, ajusteInicial), { w:800, h:1000, x:100, y:0 })
  assert.deepEqual(enquadramento(800, 1600, { zoom:2, x:100, y:100 }), { w:400, h:500, x:400, y:1100 })
  for (const [w,h] of [[2400,1200],[1200,2400],[800,1000]]) {
    const r = enquadramento(w,h,{ zoom:3, x:30, y:70 })
    assert.ok(r.x >= 0 && r.y >= 0 && r.x+r.w <= w && r.y+r.h <= h)
    assert.ok(Math.abs(r.w/r.h - .8) < 1e-9)
  }
})

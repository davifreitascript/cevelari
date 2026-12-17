export interface ContribuicaoPix {
  contribuicao_id: string
  ambiente: 'teste' | 'producao'
  status: 'aguardando_pagamento'
  metodo?: 'mercado_pago' | 'pix_direto'
  valor: string
  qr_code: string
  qr_code_base64: string | null
  pix_expira_em: string | null
  txid?: string
  nome_recebedor?: string
}

const mensagens: Record<string, string> = {
  PIX_CHAVE_INDISPONIVEL: 'Cadastre uma chave principal válida em Minhas chaves Pix.',
  PIX_ACEITE_OBRIGATORIO: 'Confirme a autorização antes de ativar.',
  PIX_MFA_OBRIGATORIO: 'Confirme sua autenticação em dois fatores.',
  PIX_REFERENCIA_DUPLICADA: 'Este identificador já foi utilizado em outro recebimento.',
  PIX_DADOS_INVALIDOS: 'Confirme a declaração de conferência do crédito.',
  PIX_REVISAO_CANCELADA: 'Este registro foi cancelado pela administração.',
  PIX_JA_CONFIRMADO: 'Este recebimento já foi registrado.',
  PIX_INDISPONIVEL: 'Operação indisponível.',
}

export function mensagemErroRecebimentosPix(erro: unknown, autorizacaoProducao = false) {
  if (erro && typeof erro === 'object' && 'message' in erro && typeof erro.message === 'string') {
    if (erro.message === 'PIX_INDISPONIVEL' && autorizacaoProducao) {
      return 'Não foi possível autorizar a chave principal. Atualize a página e confira a chave e as configurações antes de tentar novamente.'
    }
    if (Object.prototype.hasOwnProperty.call(mensagens, erro.message)) return mensagens[erro.message]
  }
  return 'Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.'
}

type ErroAuth = { code?: string; error_code?: string; name?: string; message?: string; msg?: string; status?: number }

function detalhes(erro: unknown): ErroAuth {
  return erro && typeof erro === 'object' ? erro as ErroAuth : {}
}

export function sessaoAuthIndisponivel(erro: unknown): boolean {
  const e = detalhes(erro)
  return ['session_not_found', 'session_expired', 'refresh_token_not_found', 'refresh_token_already_used', 'bad_jwt', 'no_authorization'].includes(e.code ?? e.error_code ?? '')
    || e.name === 'AuthSessionMissingError'
    || /auth session missing|session (not found|expired)/i.test(e.message ?? e.msg ?? '')
}

export function mensagemErroAuth(erro: unknown, contexto: 'senha' | 'login' | 'recuperacao' | 'cadastro'): string {
  const e = detalhes(erro)
  const codigo = e.code ?? e.error_code
  const mensagem = e.message ?? e.msg ?? ''
  // Algumas versões do Auth respondem 422 com texto e sem error_code.
  const minimo = /password (?:should|must) be at least (\d{1,3}) characters/i.exec(mensagem)
  if (minimo && Number(minimo[1]) >= 6 && Number(minimo[1]) <= 128) return `Sua senha precisa ter pelo menos ${Number(minimo[1])} caracteres.`
  if (/password.*(?:must|should).*different|new password.*same.*old/i.test(mensagem)) return 'Escolha uma senha diferente da anterior.'
  if (sessaoAuthIndisponivel(erro)) return 'Sua sessão expirou ou não está disponível. Entre novamente ou solicite um novo link de acesso.'
  if (codigo === 'weak_password' || e.name === 'AuthWeakPasswordError' || /password.*(?:weak|required characters|character requirements)/i.test(mensagem)) return 'A senha não atende à política de segurança. Confira todos os requisitos e escolha outra senha.'
  if (codigo === 'same_password') return 'Escolha uma senha diferente da anterior.'
  if (codigo === 'otp_expired' || codigo === 'invite_not_found' || codigo === 'flow_state_expired') return 'O link expirou ou já foi utilizado. Solicite um novo link.'
  if (codigo === 'insufficient_aal' || codigo === 'reauthentication_needed' || codigo === 'reauthentication_not_valid') return 'Confirme sua identidade novamente para continuar. Solicite um link de recuperação de senha.'
  if (codigo === 'email_not_confirmed') return 'Confirme seu e-mail antes de entrar. Verifique também a caixa de spam.'
  if (codigo === 'over_request_rate_limit' || codigo === 'over_email_send_rate_limit') return 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'
  if (e.name === 'AuthRetryableFetchError' || e.name === 'TypeError' || codigo === 'request_timeout' || (e.status !== undefined && e.status >= 500)) return 'Não foi possível conectar à Celevari. Verifique sua conexão e tente novamente.'
  if (contexto === 'login') return 'E-mail ou senha inválidos.'
  if (contexto === 'recuperacao') return 'Não foi possível processar a solicitação. Tente novamente mais tarde.'
  if (contexto === 'cadastro') return 'Não foi possível enviar sua inscrição. Verifique os dados e tente novamente.'
  return 'Não foi possível salvar sua senha. Tente novamente.'
}

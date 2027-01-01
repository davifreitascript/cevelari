type EstadoMfa = {
  mfaLoading: boolean
  mfaErro: boolean
  mfaConfigurado: boolean
  mfaVerificado: boolean
}

// Replica somente a condição de interface: o RPC ainda verifica titular,
// sessão ativa, papel e MFA. A equipe sempre exige AAL2; formandos sem
// fator cadastrado podem editar, como já permite is_formando_mfa().
export function podeConsultarComplementosProprios(equipe: boolean, estado: EstadoMfa): boolean {
  return !estado.mfaLoading && !estado.mfaErro &&
    (estado.mfaVerificado || (!equipe && !estado.mfaConfigurado))
}

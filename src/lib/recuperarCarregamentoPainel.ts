const CHAVE_TENTATIVA = 'celevari:recuperacao-painel'
const INTERVALO_MS = 60_000

export function recuperarCarregamentoPainel(
  evento: Event,
  navegador: Pick<Window, 'location' | 'sessionStorage'> = window,
  agora = Date.now(),
) {
  if (!/^\/(admin|formando)(\/|$)/.test(navegador.location.pathname)) return

  try {
    const anterior = Number(navegador.sessionStorage.getItem(CHAVE_TENTATIVA))
    if (anterior > 0 && agora - anterior < INTERVALO_MS && agora >= anterior) return
    navegador.sessionStorage.setItem(CHAVE_TENTATIVA, String(agora))
    navegador.location.reload()
    evento.preventDefault()
  } catch {
    // Se o armazenamento estiver bloqueado, o limite de tentativas não pode ser garantido.
    // A falha original segue para a tela de recuperação.
  }
}

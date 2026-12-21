// O diálogo nativo mantém a página de fundo bloqueada durante a saída.
export async function fecharDialogo(dialog: HTMLDialogElement | null) {
  if (!dialog?.open) return true
  if (dialog.dataset.saindo) return false
  dialog.dataset.saindo = 'true'
  dialog.inert = true
  try {
    const saida = dialog.getAnimations?.().find(a =>
      'animationName' in a && a.animationName === 'cv-dialogo-sair',
    )
    if (saida) {
      let limite: number | undefined
      try {
        await Promise.race([
          saida.finished,
          new Promise<void>(resolve => { limite = window.setTimeout(resolve, 350) }),
        ])
      } finally {
        window.clearTimeout(limite)
      }
    }
  } catch {
    // Uma animação cancelada não deve impedir o fechamento.
  } finally {
    dialog.inert = false
    if (dialog.open) dialog.close()
    delete dialog.dataset.saindo
  }
  return dialog.isConnected
}

/** Mantém a hierarquia de acesso do cabeçalho. As rotas preservam suas próprias proteções. */
export function rotaPainelConta({isAdmin, isModerador, isFormando}: {
  isAdmin: boolean
  isModerador: boolean
  isFormando: boolean
}) {
  if (isAdmin) return '/admin'
  if (isModerador) return '/moderador'
  if (isFormando) return '/formando/painel'
  return '/conta'
}

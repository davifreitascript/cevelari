// Compara sem alterar os valores cadastrados nem esconder cargos distintos.
export function cargoRepeteCurso(cargo: string | null | undefined, curso: string | null | undefined) {
  const normalizar = (v: string | null | undefined) => (v ?? '').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR')
  const c=normalizar(cargo)
  return c!=='' && c===normalizar(curso)
}

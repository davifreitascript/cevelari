export const ITENS_POR_PAGINA=15
function normalizar(texto:string) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR')
}
export function filtrarFormandos<T extends {nome:string;curso:string;username?:string|null}>(formandos:T[],busca:string):T[] {
  const termos=normalizar(busca.trim().replace(/@/g,'')).split(/\s+/).filter(Boolean)
  return formandos.filter(f=>{
    const texto=normalizar(f.nome+' '+f.curso+' '+(f.username??''))
    return termos.every(termo=>texto.includes(termo))
  })
}
export function recortarPagina<T>(itens:T[],pagina:number) {
  const totalPaginas=Math.max(1,Math.ceil(itens.length/ITENS_POR_PAGINA))
  const atual=Math.min(totalPaginas,Math.max(1,pagina))
  const inicio=(atual-1)*ITENS_POR_PAGINA
  const fim=Math.min(inicio+ITENS_POR_PAGINA,itens.length)
  return {itens:itens.slice(inicio,fim),atual,totalPaginas,inicio,fim}
}

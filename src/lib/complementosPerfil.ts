export const moldurasPerfil = [
  {valor:'minimalista',nome:'Minimalista'},
  {valor:'dourada',nome:'Dourada'},
  {valor:'esmeralda',nome:'Esmeralda'},
  {valor:'safira',nome:'Safira'},
] as const
export type Moldura = typeof moldurasPerfil[number]['valor']
export type ComplementosPerfil = {
  cargo:string; instituicao:string; interesses:string; frase:string;
  instagram:string; linkedin:string; github:string; portfolio:string;
  moldura:Moldura; mostrar_detalhes:boolean; mostrar_links:boolean
}
export const camposDetalhes = [
  {id:'cargo',label:'Cargo ou área de atuação',max:80,placeholder:'Ex.: Engenharia de software'},
  {id:'instituicao',label:'Instituição de ensino',max:100,placeholder:'Ex.: Universidade'},
  {id:'interesses',label:'Interesses e habilidades',max:180,placeholder:'Ex.: Design, tecnologia, fotografia'},
  {id:'frase',label:'Frase de destaque',max:140,placeholder:'Uma frase que represente você'},
] as const
export const camposLinks = [
  {id:'instagram',label:'Instagram',max:30,placeholder:'seu_usuario',prefixo:'https://instagram.com/'},
  {id:'linkedin',label:'LinkedIn',max:100,placeholder:'seu-perfil',prefixo:'https://linkedin.com/in/'},
  {id:'github',label:'GitHub',max:39,placeholder:'seu-usuario',prefixo:'https://github.com/'},
  {id:'portfolio',label:'Portfólio',max:200,placeholder:'https://seusite.com',prefixo:''},
] as const
export function complementosPadrao(d?: Partial<ComplementosPerfil>|null):ComplementosPerfil {
  const texto=(v:unknown)=>typeof v==='string'?v:''
  return {cargo:texto(d?.cargo),instituicao:texto(d?.instituicao),interesses:texto(d?.interesses),frase:texto(d?.frase),
    instagram:texto(d?.instagram),linkedin:texto(d?.linkedin),github:texto(d?.github),portfolio:texto(d?.portfolio),
    moldura:moldurasPerfil.find(m=>m.valor===d?.moldura)?.valor??'minimalista',
    mostrar_detalhes:d?.mostrar_detalhes!==false,mostrar_links:d?.mostrar_links!==false}
}
export function linkValido(tipo:typeof camposLinks[number]['id'],valor:string):boolean {
  if(!valor)return true
  switch(tipo){
    case 'instagram': return /^[A-Za-z0-9_.]{1,30}$/.test(valor)
    case 'linkedin': return /^[A-Za-z0-9_-]{3,100}$/.test(valor)
    case 'github': return /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(valor)
    case 'portfolio': return /^https:\/\/([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,24}(\/[A-Za-z0-9._~/-]*)?$/.test(valor)
  }
}
export function linksPerfil(d:ComplementosPerfil) {
  if(!d.mostrar_links)return []
  return camposLinks.flatMap(c=>{const v=d[c.id].trim();return v&&linkValido(c.id,v)?[{id:c.id,label:c.label,url:c.prefixo+v}]:[]})
}

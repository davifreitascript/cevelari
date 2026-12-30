export function formatarEntradaCelevari(entrada?:string|null):string {
 if(!entrada || !/^\d{4}-(0[1-9]|1[0-2])$/.test(entrada))return ''
 const data=new Date(entrada+'-01T12:00:00Z')
 if(!Number.isFinite(data.getTime()))return ''
 return new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(data)
}

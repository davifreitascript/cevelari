// Recebe e processa uma mensagem por chamada. A fila permanece persistente
// quando o processador falha; a resposta 503 permite uma nova tentativa.
type Resultado = {status:number;resultado:string}
export async function receberEProcessarTeste(
  receber: () => Promise<Resultado>,
  processar: () => Promise<Resultado>,
): Promise<Resultado> {
  const recebido = await receber()
  if (recebido.status !== 200) return recebido
  try {
    const processado = await processar()
    if (processado.status !== 200) return {status:503,resultado:'evento_aguardando_processamento'}
    return {status:200,resultado:'notificacao_processada'}
  } catch {
    return {status:503,resultado:'evento_aguardando_processamento'}
  }
}

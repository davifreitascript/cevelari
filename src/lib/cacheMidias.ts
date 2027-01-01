// Cache volátil: nunca persiste imagens privadas em IndexedDB, localStorage ou service worker.
type Entrada = { blob: Blob; expira: number }
export class CacheMidias {
  private escopo = ''
  private geracao = 0
  private entradas = new Map<string, Entrada>()
  private pendentes = new Map<string, Promise<Blob>>()
  private bytes = 0
  private limite: number
  private ttl: number
  private agora: () => number
  constructor(limite = 32 * 1024 * 1024, ttl = 120_000, agora = Date.now) {
    this.limite=limite; this.ttl=ttl; this.agora=agora
  }
  ativar(escopo: string) {
    if (escopo === this.escopo) return
    this.escopo = escopo; this.geracao++
    this.entradas.clear(); this.pendentes.clear(); this.bytes = 0
  }
  ativo(escopo: string) { return Boolean(escopo && escopo === this.escopo) }
  ler(escopo: string, chave: string): Blob | null {
    if (!escopo || escopo !== this.escopo) return null
    const e = this.entradas.get(chave)
    if (!e) return null
    this.entradas.delete(chave)
    if (e.expira <= this.agora()) { this.bytes -= e.blob.size; return null }
    this.entradas.set(chave, e)
    return e.blob
  }
  obter(escopo: string, chave: string, carregar: () => Promise<Blob>, validade = this.ttl): Promise<Blob> {
    if (!escopo || escopo !== this.escopo) return Promise.reject(new Error('Sessão alterada'))
    const existente = this.ler(escopo, chave)
    if (existente) return Promise.resolve(existente)
    const pendente = this.pendentes.get(chave)
    if (pendente) return pendente
    const geracao = this.geracao
    const inicio = this.agora()
    const p = Promise.resolve().then(()=>{
      if (geracao !== this.geracao || escopo !== this.escopo) throw new Error('Sessão alterada')
      return carregar()
    }).then(blob => {
      if (geracao !== this.geracao || escopo !== this.escopo) throw new Error('Sessão alterada')
      if (!blob.size) throw new Error('Imagem vazia')
      const expira = inicio + validade
      if (blob.size <= this.limite && expira > this.agora()) {
        while (this.bytes + blob.size > this.limite || this.entradas.size >= 128) {
          const primeira = this.entradas.keys().next().value
          if (primeira === undefined) break
          this.bytes -= this.entradas.get(primeira)!.blob.size; this.entradas.delete(primeira)
        }
        this.entradas.set(chave, { blob, expira }); this.bytes += blob.size
      }
      return blob
    }).finally(() => { if (this.pendentes.get(chave) === p) this.pendentes.delete(chave) })
    this.pendentes.set(chave, p)
    return p
  }
  validadeRestante(escopo: string, chave: string) {
    if (escopo !== this.escopo) return 0
    return Math.max(0, (this.entradas.get(chave)?.expira ?? 0) - this.agora())
  }
}
export const cacheMidias = new CacheMidias()

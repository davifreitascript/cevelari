import { useEffect, useRef, useState } from 'react'

type Api = {
  render: (el: HTMLElement, options: {
    sitekey:string; action:string; theme:'light'; callback:(token:string)=>void;
    'expired-callback':()=>void; 'error-callback':()=>void; 'timeout-callback':()=>void
  }) => string
  remove: (id:string)=>void
  reset: (id:string)=>void
}
const api = () => (window as unknown as {turnstile?:Api}).turnstile
let loading: Promise<Api> | undefined

function obterApi():Promise<Api> {
  const pronta = api()
  if (pronta) return Promise.resolve(pronta)
  if (loading) return loading
  const tarefa = new Promise<Api>((resolve,reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]')
    const inicio = Date.now()
    const timer = window.setInterval(()=>{
      const atual = api()
      if (atual || Date.now()-inicio > 15000) {
        window.clearInterval(timer)
        if (atual) resolve(atual)
        else reject(new Error('Turnstile indisponível'))
      }
    },100)
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  })
  loading = tarefa.catch(error => { loading = undefined; throw error })
  return loading
}

export default function TurnstilePix({ onToken, reset }: { onToken:(token:string)=>void; reset:number }) {
  const container = useRef<HTMLDivElement>(null)
  const widget = useRef<string|null>(null)
  const [erro,setErro] = useState('')
  const [revisao,setRevisao] = useState(0)
  useEffect(()=>{
    let ativo = true
    let instance:Api|undefined
    const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string|undefined
    onToken('')
    if (!sitekey) { setErro('Verificação de segurança não configurada.'); return }
    setErro('')
    void obterApi().then(t=>{
      if (!ativo || !container.current) return
      instance = t
      widget.current = t.render(container.current,{
        sitekey, action:'pix_direto', theme:'light',
        callback: token => { if(ativo){setErro('');onToken(token)} },
        'expired-callback':()=>{if(ativo){onToken('');setErro('Verificação expirada. Atualize a verificação.')}} ,
        'error-callback':()=>{if(ativo){onToken('');setErro('Verificação indisponível. Tente novamente.')}} ,
        'timeout-callback':()=>{if(ativo){onToken('');setErro('Tempo de verificação encerrado. Tente novamente.')}} ,
      })
    }).catch(()=>{if(ativo){onToken('');setErro('Não foi possível carregar a verificação.')}})
    return ()=>{
      ativo=false
      if(instance && widget.current!==null) { try { instance.remove(widget.current) } catch { /* widget removido */ } }
      widget.current=null
    }
  },[onToken,revisao])
  useEffect(()=>{
    if(widget.current!==null) {
      onToken('')
      try { api()?.reset(widget.current) } catch { setErro('Atualize a verificação.') }
    }
  },[reset,onToken])
  return <div className="space-y-2">
    <div ref={container} />
    {erro && <p role="alert" className="text-xs text-red-700">{erro}</p>}
    {erro && <button type="button" className="text-xs underline" onClick={()=>setRevisao(v=>v+1)}>Atualizar verificação</button>}
  </div>
}

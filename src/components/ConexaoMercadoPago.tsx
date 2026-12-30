import { useEffect, useRef, useState } from 'react'
import { Wallet, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'

type Situacao = { conectada: boolean; pix_disponivel: boolean; ambiente: 'teste'; checkout_disponivel: false }

// Só é apresentado no build ligado ao projeto isolado de homologação.
export const marketplaceHomologacao = import.meta.env.VITE_SUPABASE_URL === 'https://lutsejvjiinjvzgrjtrw.supabase.co'

export default function ConexaoMercadoPago({ aceiteLegal }: { aceiteLegal: boolean }) {
  const [situacao, setSituacao] = useState<Situacao | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro,setErro] = useState('')
  const trava=useRef(false)
  const [revisao,setRevisao]=useState(0)
  useEffect(()=>{
    if(!marketplaceHomologacao)return
    let ativo=true
    void supabase.functions.invoke('mp-marketplace-conta',{body:{acao:'status'}}).then(({data,error})=>{
      if(!ativo)return
      if(error || typeof data?.conectada!=='boolean' || typeof data?.pix_disponivel!=='boolean' || data.ambiente!=='teste' || data.checkout_disponivel!==false){
        setSituacao(null);setErro('Não foi possível consultar a conexão.');return
      }
      setSituacao(data);setErro('')
    }).catch(()=>{if(ativo)setErro('Não foi possível consultar a conexão.')})
    return ()=>{ativo=false}
  },[revisao])
  if(!marketplaceHomologacao)return null

  async function executar(acao:'conectar'|'desconectar'){
    if(trava.current || !situacao || (acao==='conectar'&&!aceiteLegal))return
    trava.current=true;setOcupado(true);setErro('')
    try{
      const {data,error}=await supabase.functions.invoke('mp-marketplace-conta',{body:{acao}})
      if(error)throw error
      if(acao==='conectar'){
        const url=new URL(data?.url)
        if(url.origin!=='https://auth.mercadopago.com.br'||url.pathname!=='/authorization')throw new Error()
        window.location.assign(url.toString())
      }else{
        if(data?.sucesso!==true)throw new Error()
        setRevisao(n=>n+1)
      }
    }catch{setErro(acao==='conectar'?'Não foi possível iniciar a conexão. Confira o aceite e tente novamente.':'Não foi possível desconectar.')}
    finally{trava.current=false;setOcupado(false)}
  }
  return <section className="cv-receb-pix-panel" aria-labelledby="mp-conexao-titulo">
    <header className="cv-receb-pix-heading">
      <h2 id="mp-conexao-titulo"><Wallet size={21} aria-hidden="true"/> Mercado Pago</h2>
      <p className="text-sm">Conecte sua conta fictícia para preparar recebimentos automáticos.</p>
    </header>
    <div className="cv-receb-pix-config">
      <p className="cv-receb-pix-label">Homologação · pagamentos reais desativados</p>
      <p role="status">{situacao===null?'Conexão não verificada':situacao.conectada?'Conta conectada':'Conta não conectada'}</p>
      {situacao?.conectada && <p className="text-sm">{situacao.pix_disponivel?'Pix disponível para esta conta.':'Pix ainda indisponível para esta conta.'}</p>}
      {!aceiteLegal && <p className="text-sm">Registre o aceite dos documentos para conectar a conta.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado||!situacao||!aceiteLegal} className="cv-receb-pix-button cv-receb-pix-button-primary" onClick={()=>void executar('conectar')}>{ocupado?'Aguarde…':situacao?.conectada?'Reconectar conta':'Conectar Mercado Pago'}</button>
        {situacao?.conectada && <button type="button" disabled={ocupado} className="cv-receb-pix-button" onClick={()=>void executar('desconectar')}>Desconectar da Celevari</button>}
        <button type="button" disabled={ocupado} className="cv-receb-pix-button" onClick={()=>setRevisao(n=>n+1)}><RefreshCw size={15} aria-hidden="true"/> Atualizar</button>
      </div>
      {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
    </div>
  </section>
}

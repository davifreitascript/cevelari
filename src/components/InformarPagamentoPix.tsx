import {useRef,useState} from 'react'
import {supabase} from '../lib/supabase'

export default function InformarPagamentoPix({id,status,aoInformar}:{id:string;status:string|null;aoInformar:(status:string)=>void}){
  const [ocupado,setOcupado]=useState(false)
  const [erro,setErro]=useState('')
  const lock=useRef(false)
  async function informar(){
    if(lock.current||status)return
    if(!window.confirm('Você já realizou o Pix no aplicativo do seu banco? Esta declaração não confirma o recebimento.'))return
    lock.current=true;setOcupado(true);setErro('')
    try{
      const token=sessionStorage.getItem('pix-direto:token:'+id)
      if(!token){setErro('Abra a contribuição na aba original.');return}
      const {data,error}=await supabase.functions.invoke('pix-direto',{body:{acao:'informar',contribuicao_id:id,recuperacao_token:token}})
      if(error||data?.sucesso!==true||data.contribuicao_id!==id||!['pendente','aprovado','rejeitado'].includes(data.declaracao_status)){
        setErro('Não foi possível registrar a declaração. Tente consultar a mesma contribuição. Não pague novamente.');return
      }
      aoInformar(data.declaracao_status)
    }catch{setErro('Falha de conexão. Não pague novamente.')}
    finally{lock.current=false;setOcupado(false)}
  }
  return <section className="mt-4 space-y-3 border-t border-[#e2dbcf] pt-4">
    {status==='pendente'?<p role="status">Pagamento informado. Aguarde a conferência administrativa. Ainda não há confirmação do recebimento. Não pague novamente.</p>:
    status==='rejeitado'?<p role="status">A declaração não foi aprovada. Se já pagou, procure o suporte. Não pague novamente.</p>:
    status==='aprovado'?<p role="status">Declaração analisada. Consulte a situação da contribuição.</p>:<>
    <p className="text-sm">Já efetuou o Pix? Informe o envio para análise. O comprovante é opcional; a contribuição só será contabilizada após conferência administrativa.</p>
    <button type="button" className="rounded bg-[#201d19] px-4 py-2 text-white disabled:opacity-50" disabled={ocupado} onClick={()=>void informar()}>{ocupado?'Registrando…':'Já realizei o Pix'}</button>
    </>}
    {erro&&<p role="alert" className="text-sm text-red-700">{erro}</p>}
  </section>
}

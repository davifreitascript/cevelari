import {useRef,useState} from 'react'
import {supabase} from '../lib/supabase'
export default function EnviarComprovantePix({id,opcional=false}:{id:string;opcional?:boolean}){
 const [arquivo,setArquivo]=useState<File|null>(null)
 const [ocupado,setOcupado]=useState(false)
 const [enviado,setEnviado]=useState(false)
 const [erro,setErro]=useState('')
 const lock=useRef(false)
 async function enviar(){
 if(lock.current||!arquivo||enviado)return
 if(arquivo.size<1||arquivo.size>5242880||!['application/pdf','image/jpeg','image/png'].includes(arquivo.type)){setErro('Selecione PDF, JPEG ou PNG de até 5 MB.');return}
 lock.current=true;setOcupado(true);setErro('')
 try{
 const token=sessionStorage.getItem('pix-direto:token:'+id)
 if(!token){setErro('Abra a contribuição na aba original.');return}
 const {data,error}=await supabase.functions.invoke('enviar-comprovante-pix',{body:arquivo,headers:{'Content-Type':arquivo.type,'x-contribuicao-id':id,'x-recuperacao-token':token}})
 if(error||data?.sucesso!==true){setErro('Não foi possível confirmar o envio. Não pague novamente. Consulte o suporte se necessário.');return}
 setEnviado(true);setArquivo(null)
 }catch{setErro('Falha de conexão. Não pague novamente.')}
 finally{lock.current=false;setOcupado(false)}
 }
 return <section className="mt-4 space-y-3 border-t border-[#e2dbcf] pt-4">
 <h3 className="font-medium">{opcional?'Anexar comprovante (opcional)':'Comprovante obrigatório'}</h3>
 {enviado?<p role="status">Comprovante enviado. Aguarde a análise administrativa.</p>:<>
 <p className="text-sm">{opcional?'Se desejar, anexe o comprovante para facilitar a análise.':'Após pagar, envie o comprovante bancário.'} O pagamento só será contabilizado após aprovação administrativa.</p>
 <label className="block text-sm">Comprovante (PDF, JPEG ou PNG, até 5 MB)<input className="mt-2 block w-full text-sm" type="file" accept="application/pdf,image/jpeg,image/png" disabled={ocupado} onChange={e=>{setArquivo(e.target.files?.[0]??null);setErro('')}}/></label>
 <button type="button" className="rounded bg-[#201d19] px-4 py-2 text-white disabled:opacity-50" disabled={!arquivo||ocupado} onClick={()=>void enviar()}>{ocupado?'Enviando…':'Enviar comprovante'}</button>
 </>}
 {erro&&<p role="alert" className="text-sm text-red-700">{erro}</p>}
 </section>
}

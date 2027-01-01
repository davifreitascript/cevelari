import { useRef,useState } from 'react'
import { Link,useNavigate } from 'react-router-dom'
import { Trash2,X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase,identificarSessao } from '../lib/supabase'
import '../styles/excluir-conta.css'

const mensagens:Record<string,string>={
 email:'Digite o mesmo e-mail cadastrado na sua conta.',
 codigo:'Código inválido, expirado ou com tentativas esgotadas. Solicite um novo código.',
 limite:'Aguarde pelo menos um minuto entre envios. Limite de três solicitações por hora.',
 mfa:'Confirme a autenticação em duas etapas antes de continuar.',
 administrador:'Contas administrativas precisam transferir ou revogar o acesso administrativo antes da exclusão.',
 envio:'Não foi possível enviar o código. Aguarde um minuto e tente novamente.',
 sessao:'Sua sessão expirou. Entre novamente para continuar.',
 negado:'Não foi possível validar sua conta ou sessão.'
}
export default function ExcluirConta(){
 const {session,isAdmin,isFormando,isModerador,adminLoading,formandoLoading,moderadorLoading,mfaConfigurado,mfaVerificado,mfaLoading}=useAuth()
 const navigate=useNavigate()
 const dialog=useRef<HTMLDialogElement>(null)
 const trava=useRef(false)
 const [email,setEmail]=useState('')
 const [codigo,setCodigo]=useState('')
 const [pedido,setPedido]=useState<string|null>(null)
 const [ocupado,setOcupado]=useState(false)
 const [erro,setErro]=useState('')
 const [sucesso,setSucesso]=useState(false)
 const precisaMfa=(isFormando||isModerador||mfaConfigurado)&&!mfaVerificado
 const indisponivel=adminLoading||formandoLoading||moderadorLoading||mfaLoading||!session?.user.email
 function abrir(){
  setEmail('');setCodigo('');setPedido(null);setErro('');setSucesso(false)
  dialog.current?.showModal()
 }
 async function executar(acao:'enviar'|'confirmar'){
  if(trava.current||!session||isAdmin||precisaMfa)return
  if(email.trim().toLowerCase()!==session.user.email?.trim().toLowerCase()){setErro(mensagens.email);return}
  if(acao==='confirmar'&&(!pedido||!/^\d{6}$/.test(codigo))){setErro('Informe os seis dígitos do código.');return}
  trava.current=true;setOcupado(true);setErro('')
  try{
   const {data,error}=await supabase.auth.getSession()
   if(error||!data.session||identificarSessao(data.session)!==identificarSessao(session))throw new Error('sessao')
   const response=await fetch(import.meta.env.VITE_SUPABASE_URL+'/functions/v1/excluir-conta',{
    method:'POST',headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({acao,email:email.trim(),...(acao==='confirmar'?{pedido,codigo}: {})})
   })
   const resultado=await response.json().catch(()=>null)
   if(!response.ok||resultado?.ok!==true)throw new Error(resultado?.erro??'indisponivel')
   if(acao==='enviar'){if(typeof resultado.pedido!=='string')throw new Error('indisponivel');setPedido(resultado.pedido);setCodigo('')}
   else{
    setSucesso(true);setCodigo('');setEmail('');setPedido(null)
    // O Auth já foi excluído. Encerrar apenas a sessão local que iniciou o pedido.
    const {data:atual}=await supabase.auth.getSession()
    if(identificarSessao(atual.session)===identificarSessao(session))await supabase.auth.signOut({scope:'local'}).catch(()=>{})
    dialog.current?.close()
    navigate('/login',{replace:true,state:{contaExcluida:true}})
   }
  }catch(e){setErro(mensagens[e instanceof Error?e.message:'']??'Não foi possível concluir a operação. Tente novamente.')}
  finally{trava.current=false;setOcupado(false)}
 }
 return <section className="cv-excluir-conta" aria-labelledby="cv-excluir-titulo">
  <div><h3 id="cv-excluir-titulo"><Trash2 size={18} aria-hidden="true"/> Excluir conta</h3><p>Remova seu acesso e perfil da Celevari. Registros financeiros e obrigatórios são preservados.</p></div>
  {isAdmin?<p>Por segurança, contas administrativas precisam ter o acesso administrativo transferido ou revogado antes da exclusão.</p>:precisaMfa?<Link to={mfaConfigurado?'/verificar-2fa':'/configurar-2fa'} className="cv-excluir-verificar">Confirmar segurança da conta</Link>:<button type="button" className="cv-excluir-abrir" disabled={indisponivel} onClick={abrir}>Excluir minha conta</button>}
  <dialog ref={dialog} className="cv-excluir-dialog" aria-labelledby="cv-excluir-dialog-titulo" onCancel={e=>{if(trava.current)e.preventDefault()}}>
   <form onSubmit={e=>{e.preventDefault();void executar(pedido?'confirmar':'enviar')}}>
    <header><h2 id="cv-excluir-dialog-titulo">Excluir minha conta</h2><button type="button" disabled={ocupado} aria-label="Fechar" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
    <p>A exclusão é irreversível. Digite o e-mail cadastrado para receber o código de confirmação.</p>
    <label htmlFor="cv-excluir-email">E-mail da conta</label>
    <input id="cv-excluir-email" type="email" autoComplete="email" required disabled={ocupado||!!pedido} value={email} onChange={e=>setEmail(e.target.value)} maxLength={254}/>
    {pedido&&<><p role="status">Código enviado ao seu e-mail. Válido por 10 minutos.</p><label htmlFor="cv-excluir-codigo">Código de confirmação</label><input id="cv-excluir-codigo" type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} disabled={ocupado} value={codigo} onChange={e=>setCodigo(e.target.value.replace(/\D/g,''))}/><button type="button" disabled={ocupado} className="cv-excluir-reenviar" onClick={()=>void executar('enviar')}>Reenviar código</button></>}
    {erro&&<p role="alert" className="cv-excluir-erro">{erro}</p>}
    {sucesso&&<p role="status">Conta excluída.</p>}
    <footer><button type="button" disabled={ocupado} onClick={()=>dialog.current?.close()}>Cancelar</button><button type="submit" className={pedido?'cv-excluir-confirmar':'cv-excluir-enviar'} disabled={ocupado}>{ocupado?'Aguarde…':pedido?'Excluir definitivamente':'Enviar código'}</button></footer>
   </form>
  </dialog>
 </section>
}

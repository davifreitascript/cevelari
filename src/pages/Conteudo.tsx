import { useDialogo } from '../context/DialogoContext'
import ImagemProtegida from '../components/ImagemProtegida'
import { uploadImagemSeguro } from '../lib/uploadImagemSeguro'
import { useToast } from '../context/ToastContext'
import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'

type Foto = { arquivo:string; legenda:string; publicada:boolean }
const bucket = supabase.storage.from('album-turma')
const botao = 'rounded-lg border border-[#c5a46d]/60 px-4 py-2 text-[#c5a46d] hover:bg-[#c5a46d]/10 transition disabled:opacity-50'
const campo = 'block w-full rounded-lg border border-white/20 p-3 mt-2 bg-[#121212]'

async function converter(file:File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10485760)
    throw new Error('imagem')
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const escala = Math.min(1,1920/Math.max(bitmap.width,bitmap.height))
  canvas.width = Math.max(1,Math.round(bitmap.width*escala))
  canvas.height = Math.max(1,Math.round(bitmap.height*escala))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error()
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b && b.size<=5242880?resolve(b):reject(),'image/jpeg',.86))
}

function Imagem({foto}:{foto:Foto}) {
  const [aberta,setAberta] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const src=bucket.getPublicUrl(foto.arquivo).data.publicUrl
  useEffect(()=>{if(aberta && !dialog.current?.open)dialog.current?.showModal()},[aberta])
  return <>
    <button type="button" className="block w-full overflow-hidden rounded-xl" onClick={()=>setAberta(true)}>
      <ImagemProtegida tamanho={640} loading="lazy" className="aspect-[4/3] w-full object-cover motion-safe:transition-transform motion-safe:hover:scale-105" src={src} alt={foto.legenda}/>
    </button>
    {aberta && <dialog ref={dialog} onClose={()=>setAberta(false)} className="m-auto rounded-xl bg-[#171614] text-white p-4 backdrop:bg-black/80">
      <ImagemProtegida src={src} fetchPriority="high" alt={foto.legenda} className="max-h-[70vh] max-w-[82vw] object-contain"/>
      <p className="my-3 break-words">{foto.legenda}</p>
      <button type="button" className={botao} onClick={()=>dialog.current?.close()}>Fechar</button>
    </dialog>}
  </>
}

function Editorial({admin=false,turma=false}:{admin?:boolean;turma?:boolean}) {
  const confirmarAcao = useDialogo()
  const notificar = useToast()
  const [info,setInfo]=useState<{titulo:string;historia:string}|null>(null)
  const [fotos,setFotos]=useState<Foto[]>([])
  const [pagina,paginar]=useState(0)
  const [total,setTotal]=useState(0)
  const [versao,reler]=useState(0)
  const [estado,setEstado]=useState('lendo')
  const [aviso,avisar]=useState('')
  const [ocupado,bloquear]=useState(false)
  useEffect(()=>{
    let ativo=true
    async function ler(){
      if(turma || admin){
        const {data,error}=await supabase.from('turma_site').select('titulo,historia').eq('id',1).single()
        if(error) throw error
        if(ativo)setInfo(prev=>prev??data)
      }
      if(!turma){
        let query=supabase.from('album_site').select('arquivo,legenda,publicada',{count:'exact'})
        if(!admin) query=query.eq('publicada',true)
        const {data,count,error}=await query.order('criada',{ascending:false}).order('arquivo').range(pagina*9,pagina*9+8)
        if(error)throw error
        if(ativo){setFotos(data);setTotal(count??0)}
      }
      if(ativo)setEstado('ok')
    }
    ler().catch(()=>{if(ativo)setEstado('erro')})
    return ()=>{ativo=false}
  },[admin,turma,pagina,versao])
  function atualizar(p=pagina){
    setEstado('lendo');paginar(p);reler(v=>v+1)
  }
  async function executar(fn:()=>Promise<string>){
    if(ocupado)return
    bloquear(true);avisar('Salvando…')
    try{const mensagem = await fn(); avisar(''); notificar('sucesso', mensagem)}
    catch{avisar('Não foi possível concluir. Confira os dados e atualize a página antes de repetir.')}
    finally{bloquear(false)}
  }
  return <div className="mx-auto max-w-5xl px-4 py-6 space-y-5 md:py-14 md:space-y-8">
    <h1 className="font-serif text-4xl sm:text-5xl break-words">{admin?'Turma e galeria':turma?info?.titulo??'Nossa turma':'Nossa galeria'}</h1>
    <div role="status">{aviso}</div>
    {estado==='erro'?<button className={botao} onClick={()=>atualizar()}>Falha ao carregar. Tentar novamente</button>:estado==='lendo'?<p>Carregando…</p>:<>
      {turma && info && <>
        <p className="whitespace-pre-line leading-8 max-w-2xl break-words">{info.historia}</p>
        <Link className="cv-inst-accent cv-inst-hover-ink underline underline-offset-4" to="/formandos">Conheça os formandos →</Link>
      </>}
      {admin && info && <fieldset disabled={ocupado} className="grid gap-5 lg:grid-cols-2">
        <form className="bg-[#191919] rounded-2xl p-6 space-y-5" onSubmit={e=>{
          e.preventDefault()
          const d=new FormData(e.currentTarget)
          executar(async()=>{
            const {error}=await supabase.from('turma_site').update({titulo:String(d.get('titulo')).trim(),historia:String(d.get('historia')).trim()}).eq('id',1).select('id').single()
            if(error)throw error
            return 'Texto publicado.'
          })
        }}>
          <label className="block">Título da turma<input className={campo} required name="titulo" maxLength={100} value={info.titulo} onChange={e=>setInfo({...info,titulo:e.target.value})}/></label>
          <label className="block">História<textarea className={campo} required name="historia" rows={6} maxLength={5000} value={info.historia} onChange={e=>setInfo({...info,historia:e.target.value})}/></label>
          <button className={botao}>Publicar texto</button>
        </form>
        <form className="bg-[#191919] rounded-2xl p-6 space-y-5" onSubmit={e=>{
          e.preventDefault()
          const d=new FormData(e.currentTarget)
          executar(async()=>{
            const legenda=String(d.get('legenda')).trim()
            if(!legenda)return 'Informe a legenda.'
            const imagem=await converter(d.get('foto') as File)
            const {path:arquivo}=await uploadImagemSeguro('album-turma',imagem)
            const result=await supabase.from('album_site').insert({arquivo,legenda})
            if(result.error){
              if(result.status>=400 && result.status<500)await bucket.remove([arquivo])
              throw result.error
            }
            atualizar(0);return 'Rascunho salvo. Revise antes de publicar.'
          })
        }}>
          <label className="block">Fotografia · JPEG, PNG ou WebP até 10 MB<input className={campo} type="file" name="foto" accept="image/jpeg,image/png,image/webp" required/></label>
          <label className="block">Legenda descritiva<input className={campo} name="legenda" maxLength={180} required/></label>
          <p className="text-sm text-white/70">Use somente fotos autorizadas. Evite dados pessoais na legenda.</p>
          <button className={botao}>Salvar rascunho</button>
        </form>
      </fieldset>}
      {!turma && <>
        {!total && <p>Ainda não há fotos {admin?'no álbum':'publicadas'}.</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {fotos.map(f=><figure key={f.arquivo} className="min-w-0 space-y-3">
            <Imagem foto={f}/>
            <figcaption className="break-words">{f.legenda}</figcaption>
            {admin && <div className="flex flex-wrap gap-2">
              <button disabled={ocupado} className={botao} onClick={()=>executar(async()=>{
                const {error}=await supabase.from('album_site').update({publicada:!f.publicada}).eq('arquivo',f.arquivo).select('arquivo').single()
                if(error)throw error
                setFotos(lista=>lista.map(item=>item===f?{...f,publicada:!f.publicada}:item))
                return f.publicada?'Foto retirada da galeria.':'Foto publicada.'
              })}>{f.publicada?'Ocultar':'Publicar'}</button>
              <button disabled={ocupado} className={botao} onClick={async()=>{
                if(!(await confirmarAcao({ titulo: 'Excluir foto?', mensagem: 'Excluir permanentemente esta foto?', acao: 'Excluir foto', tom: 'perigo' })))return
                executar(async()=>{
                  const {error}=await supabase.from('album_site').update({publicada:false}).eq('arquivo',f.arquivo).select('arquivo').single()
                  if(error)throw error
                  const removida=await bucket.remove([f.arquivo])
                  if(removida.error)throw removida.error
                  const result=await supabase.from('album_site').delete().eq('arquivo',f.arquivo).select('arquivo').single()
                  if(result.error)throw result.error
                  atualizar(fotos.length===1?Math.max(0,pagina-1):pagina);return 'Foto excluída.'
                })
              }}>Excluir</button>
            </div>}
          </figure>)}
        </div>
        {(pagina>0||total>9)&&<nav className="flex gap-4 bg-[#171614] rounded-xl p-3">
          <button className={botao} disabled={ocupado||!pagina} onClick={()=>atualizar(pagina-1)}>Anterior</button>
          <button className={botao} disabled={ocupado||(pagina+1)*9>=total} onClick={()=>atualizar(pagina+1)}>Próxima</button>
        </nav>}
      </>}
    </>}
  </div>
}

export function Turma(){return <main className="min-h-screen cv-institucional cv-turma-publico"><Editorial turma/></main>}
export function Galeria(){return <main className="min-h-screen bg-[#f5f1e9] text-[#201d19]"><Editorial/></main>}
export default function Conteudo(){
  const {signOut,mfaConfigurado,mfaVerificado}=useAuth()
  return <div className="flex flex-col md:flex-row min-h-screen bg-[#111] text-white">
    <PainelSidebar area="admin" onLogout={signOut}/>
    <main className="flex-1 min-w-0">{mfaConfigurado && mfaVerificado?<Editorial admin/>:<Link className="block p-10 underline" to="/configurar-2fa">Configure a autenticação em duas etapas para editar.</Link>}</main>
  </div>
}

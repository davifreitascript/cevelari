import SeloVerificado from './SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { Pencil, X, Camera, ImagePlus, Crop, LockKeyhole, Cake, UserRound, Link2, Palette, ShieldCheck, LoaderCircle } from 'lucide-react'
import SocialFormando from './SocialFormando'
import CartaoPerfilFormando from './CartaoPerfilFormando'
import ImagemProtegida from './ImagemProtegida'
import RecortarImagemPerfil from './RecortarImagemPerfil'
import { avatarOficial, perfilPadrao, bucketPerfil, bucketPerfilAdmin, imagemPerfil, proximaMudancaNome, dataLocalNascimento, normalizarNomePerfil, type FormandoBase, type Personalizacao, type PerfilPrivado } from '../lib/perfilFormando'
import type { AjusteImagem, DestinoImagem } from '../lib/recortePerfil'
import { useFotoPreview } from '../hooks/useFotoPreview'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import MidiasModeracao from './MidiasModeracao'
import { useAuth } from '../context/AuthContext'
import { useAvatarConta } from '../context/AvatarContaContext'
import { useComplementosPerfil } from '../hooks/useComplementosPerfil'
import { camposDetalhes, camposLinks, complementosPadrao, linkValido, moldurasPerfil, type ComplementosPerfil } from '../lib/complementosPerfil'
import { enviarMidiaModeracao } from '../lib/moderacaoPerfil'

export default function EditorPerfilFormando({ formando, inicial, privadoInicial, indisponivel, administrador=false, publicadoInicial=false }: { formando: FormandoBase; inicial: Personalizacao | null; privadoInicial: PerfilPrivado; indisponivel: boolean; administrador?:boolean; publicadoInicial?:boolean }) {
  const conta=useAvatarConta()
  const consultaComplementos=useComplementosPerfil(formando.id,administrador,true)
  const [salvoComplementos,setSalvoComplementos]=useState<ComplementosPerfil|null>(null)
  const [complementos,setComplementos]=useState<ComplementosPerfil>(complementosPadrao())
  const [aba,setAba]=useState<'aparencia'|'sobre'|'links'|'privacidade'>('aparencia')
  const abas=[{id:'aparencia',label:'Aparência',Icon:Palette},{id:'sobre',label:'Sobre',Icon:UserRound},{id:'links',label:'Links',Icon:Link2},{id:'privacidade',label:'Privacidade',Icon:ShieldCheck}] as const
  const dadosComplementos=salvoComplementos??consultaComplementos.dados
  function alterarComplemento<K extends keyof ComplementosPerfil>(campo:K,valor:ComplementosPerfil[K]){
    setComplementos(d=>({...d,[campo]:valor}))
  }
  const {isAdmin}=useAuth()
  const direto=administrador&&isAdmin
  const [avatarEditado,setAvatarEditado]=useState(false)
  const selos=useSelosVerificados([formando.id])
  const bucket=administrador?bucketPerfilAdmin:bucketPerfil
  const [publicacaoSalva,setPublicacaoSalva]=useState(publicadoInicial)
  const [publicar,setPublicar]=useState(publicadoInicial)
  const [salvo, setSalvo] = useState(inicial ?? perfilPadrao(formando.id))
  const [rascunho, setRascunho] = useState(salvo)
  const [privado,setPrivado]=useState(privadoInicial)
  const [nome,setNome]=useState(salvo.nome_exibicao??formando.nome)
  const [username,setUsername]=useState(salvo.username??'')
  const [nascimento,setNascimento]=useState(privadoInicial.nascimento??'')
  const [agora,setAgora]=useState(()=>Date.now())
  const proximoNome=proximaMudancaNome(privado.nome_alterado_em)
  const nomeBloqueado=Boolean(proximoNome && proximoNome.getTime()>agora)
  const nomeAtual=salvo.nome_exibicao??formando.nome
  const hoje=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(agora))
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [recorte, setRecorte] = useState<{ arquivo: Blob; destino: DestinoImagem; ajusteInicial?: AjusteImagem } | null>(null)
  const originais=useRef<Partial<Record<DestinoImagem,{arquivo:Blob;ajuste:AjusteImagem}>>>({})
  const avatar = useFotoPreview()
  const capa = useFotoPreview()
  const dialogo = useRef<HTMLDialogElement>(null)
  const trava = useRef(false)
  const notificar = useToast()
  const pathOficial=conta.pronto&&conta.perfilId===formando.id?conta.path:salvo.avatar_path
  const fotoAtual = avatar.preview || (avatarEditado ? avatarOficial(rascunho.avatar_path, formando.id, formando.foto_url,bucket) : conta.perfilId===formando.id ? conta.foto : avatarOficial(pathOficial, formando.id, formando.foto_url,bucket))
  const capaAtual = capa.preview || imagemPerfil(rascunho.capa_path, formando.id,bucket)

  useLayoutEffect(()=>{ if(aberto && !dialogo.current?.open) dialogo.current?.showModal() },[aberto])

  function abrir() {
    if (indisponivel) { notificar('erro','Personalização indisponível. Recarregue a página para tentar novamente.'); return }
    if(!dadosComplementos){consultaComplementos.recarregar();notificar('erro','Carregando personalização. Tente novamente em instantes.');return}
    setComplementos({...dadosComplementos});setAba('aparencia')
    setAvatarEditado(false);originais.current={}; setRascunho({...salvo,avatar_path:pathOficial});setNome(nomeAtual);setUsername(salvo.username??'');setPublicar(publicacaoSalva);setNascimento(privado.nascimento??'');setAgora(Date.now()); avatar.selecionar(null); capa.selecionar(null); setRecorte(null); setAberto(true)
  }
  function fechar() {
    if (trava.current) return
    originais.current={}; setAberto(false); setRecorte(null); avatar.selecionar(null); capa.selecionar(null)
    dialogo.current?.close()
  }
  function selecionar(arquivo: File | null, destino: DestinoImagem) {
    if (!arquivo) return
    if (!['image/jpeg','image/png','image/webp'].includes(arquivo.type) || arquivo.size > 5*1024*1024 || arquivo.size===0) {
      notificar('erro','Selecione uma imagem JPG, PNG ou WebP de até 5 MB.'); return
    }
    setRecorte({arquivo,destino})
  }
  async function reajustar(destino: DestinoImagem) {
    if (trava.current) return
    const original=originais.current[destino]
    if(original){setRecorte({arquivo:original.arquivo,destino,ajusteInicial:original.ajuste});return}
    const local=destino==='avatar'?avatar.arquivo:capa.arquivo
    const path=destino==='avatar'?rascunho.avatar_path:rascunho.capa_path
    if(local){setRecorte({arquivo:local,destino});return}
    if(!path)return
    trava.current=true;setOcupado(true)
    try{
      const {data,error}=await supabase.storage.from(bucket).download(path)
      if(error||!data)throw error ?? new Error('Imagem indisponível')
      setRecorte({arquivo:data,destino})
    }catch{notificar('erro','Não foi possível abrir a imagem atual. Selecione um novo arquivo.')}
    finally{trava.current=false;setOcupado(false)}
  }
  function aplicarRecorte(arquivo:File, ajuste:AjusteImagem) {
    if(!recorte)return
    originais.current[recorte.destino]={arquivo:recorte.arquivo,ajuste}
    if(recorte?.destino==='avatar') avatar.selecionar(arquivo)
    else if(recorte?.destino==='capa'){capa.selecionar(arquivo);setRascunho(p=>({...p,posicao_capa:50}))}
    setRecorte(null)
  }
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trava.current || indisponivel || recorte || !dadosComplementos) return
    const novoNome=nome===nomeAtual?null:normalizarNomePerfil(nome)
    if(novoNome!==null && (novoNome.length<2 || novoNome.length>50)){notificar('erro','Informe um nome entre 2 e 50 caracteres.');return}
    if(novoNome!==null && nomeBloqueado){notificar('erro','O nome só pode ser alterado a cada 14 dias.');return}
    if(username && !/^[a-z0-9_]{3,24}$/.test(username)){notificar('erro','Use de 3 a 24 caracteres: letras, números e sublinhado.');return}
    if(administrador&&publicar&&(!username||['Administrador','Moderador'].includes(normalizarNomePerfil(nome)))){notificar('erro','Escolha um nome e @usuário antes de publicar.');return}
    if(nascimento && (nascimento<'1900-01-01'||nascimento>hoje)){notificar('erro','Informe uma data de nascimento válida.');return}
    const linksInvalidos=camposLinks.find(c=>!linkValido(c.id,complementos[c.id].trim()))
    if(linksInvalidos){setAba('links');notificar('erro','Confira o endereço de '+linksInvalidos.label+'.');return}
    trava.current=true;setOcupado(true)
    try{
      const novo={...rascunho,avatar_path:avatarEditado?rascunho.avatar_path:pathOficial,bio:rascunho.bio===null?null:rascunho.bio.trim()}
      // O servidor confirma a autorização do administrador; os outros perfis aguardam revisão.
      let pendentes=0
      if(avatar.arquivo){
        const envio=await enviarMidiaModeracao(bucket,'avatar',avatar.arquivo,direto)
        if(envio.pendente){pendentes++;novo.avatar_path=pathOficial}
        else{if(!envio.path.startsWith(formando.id+'/'))throw new Error('MODERACAO_ENVIO_FALHOU');novo.avatar_path=envio.path}
      }
      if(capa.arquivo){
        const envio=await enviarMidiaModeracao(bucket,'capa',capa.arquivo,direto)
        if(envio.pendente){pendentes++;novo.capa_path=salvo.capa_path;novo.posicao_capa=salvo.posicao_capa}
        else{if(!envio.path.startsWith(formando.id+'/'))throw new Error('MODERACAO_ENVIO_FALHOU');novo.capa_path=envio.path}
      }
      const params={
        p_nome:novoNome,p_username:username||null,p_nascimento:nascimento||null,p_bio:novo.bio,p_avatar_path:novo.avatar_path,
        p_capa_path:novo.capa_path,p_cor:novo.cor,p_posicao_capa:novo.posicao_capa,p_complementos:complementos
      }
      const {data,error}=administrador?await supabase.rpc('admin_perfil_salvar_v2',{...params,p_publicado:publicar}):await supabase.rpc('salvar_perfil_social_v2',params)
      if(error||!data?.perfil||!data?.privado||!data?.complementos)throw error??new Error('Perfil indisponível')
      setSalvoComplementos(complementosPadrao(data.complementos));originais.current={};if(administrador)setPublicacaoSalva(Boolean(data.publicado));setSalvo(data.perfil);setRascunho(data.perfil);setPrivado(data.privado);conta.atualizar({perfilId:formando.id,path:data.perfil.avatar_path??null});setAgora(Date.now());setAberto(false);setRecorte(null)
      avatar.selecionar(null);capa.selecionar(null);dialogo.current?.close()
      notificar('sucesso',pendentes?'Perfil salvo. As novas imagens aguardam revisão.':'Perfil atualizado com sucesso.')
    }catch(error){
      const mensagem=error && typeof error==='object' && 'message' in error?String(error.message):''
      if(mensagem.includes('MODERACAO_TEXTO_REJEITADO'))notificar('erro','O texto contém termos não permitidos. Revise o nome, usuário, biografia ou informações adicionais.')
      else if(mensagem.includes('COMPLEMENTOS_LINK_INVALIDO')){setAba('links');notificar('erro','Confira os links informados.')}
      else if(mensagem.includes('COMPLEMENTOS_INVALIDOS'))notificar('erro','Revise os dados adicionais do perfil.')
      else if(mensagem.includes('MODERACAO_MIDIA_NAO_APROVADA'))notificar('erro','Selecione apenas uma imagem aprovada pela moderação.')
      else if(mensagem.includes('MODERACAO_ENVIO_FALHOU'))notificar('erro',direto?'Não foi possível salvar a imagem. Tente novamente.':'Não foi possível enviar a imagem para análise.')
      else if(mensagem.includes('USERNAME_INDISPONIVEL'))notificar('erro','Este nome de usuário já está em uso.')
      else if(mensagem.includes('PERFIL_PUBLICACAO_INCOMPLETA'))notificar('erro','Defina um nome e @usuário antes de publicar.')
      else if(mensagem.includes('USERNAME_INVALIDO'))notificar('erro','Escolha um nome de usuário válido e não reservado.')
      else if(mensagem.includes('PERFIL_NOME_INTERVALO'))notificar('erro','O nome só pode ser alterado a cada 14 dias. Recarregue para consultar o prazo.')
      else if(mensagem.includes('PERFIL_NOME_INVALIDO'))notificar('erro','Informe um nome válido de 2 a 50 caracteres.')
      else if(mensagem.includes('PERFIL_NASCIMENTO_INVALIDO'))notificar('erro','Informe uma data de nascimento válida.')
      else notificar('erro','Não foi possível confirmar a atualização. Confira seu perfil antes de tentar novamente.')
    }
    finally{trava.current=false;setOcupado(false)}
  }
  return <>
    <CartaoPerfilFormando formando={formando} perfil={salvo} complementos={dadosComplementos??complementosPadrao()} administrador={administrador} social={<SocialFormando formandoId={formando.id}/>} detalhePrivado={privado.nascimento?<span className="cf-nascimento-proprio"><Cake size={16} aria-hidden="true"/> Nascimento: {dataLocalNascimento(privado.nascimento)}</span>:null} acoes={<button type="button" className="cf-botao cf-botao-editar" aria-haspopup="dialog" onClick={abrir}><Pencil size={16}/> Editar perfil</button>}/>
    {administrador&&<div className="cf-admin-publicacao"><span>{publicacaoSalva?'Perfil visível para contas verificadas':'Perfil privado. Publique quando estiver pronto.'}</span>{publicacaoSalva&&<Link to={'/equipe/'+formando.id} className="cf-botao">Acessar perfil público</Link>}</div>}
    {createPortal(<dialog ref={dialogo} data-cv-toast-host className="cf-dialog" aria-labelledby="cf-dialog-titulo" onCancel={e=>{e.preventDefault();if(!trava.current){if(recorte)setRecorte(null);else fechar()}}}>
      {aberto && <form onSubmit={salvar} className="cf-dialog-form">
        <header className="cf-dialog-header cf-identidade-header">
          <button type="button" className="cf-icon-button" aria-label={recorte?"Cancelar recorte":"Fechar editor"} disabled={ocupado} onClick={recorte?()=>setRecorte(null):fechar}><X size={22}/></button>
          <h2 id="cf-dialog-titulo">{recorte ? (recorte.destino==='avatar'?'Ajustar foto':'Ajustar capa') : 'Editar perfil'}</h2>
          {!recorte&&<button type="submit" className="cf-botao cf-botao-principal" disabled={ocupado}>{ocupado?<><LoaderCircle className="cf-salvando" size={16}/> Salvando…</>:'Salvar'}</button>}
        </header>
        <div className="cf-dialog-body">
          {recorte ? <RecortarImagemPerfil arquivo={recorte.arquivo} destino={recorte.destino} ajusteInicial={recorte.ajusteInicial} onAplicar={aplicarRecorte} onCancelar={()=>setRecorte(null)} /> : <fieldset disabled={ocupado} className="cf-editor-form">
            <div className="cf-editor-abas" role="tablist" aria-label="Personalização do perfil">
              {abas.map((item,i)=><button key={item.id} id={'cf-tab-'+item.id} role="tab" type="button" aria-controls="cf-tab-painel" aria-selected={aba===item.id} tabIndex={aba===item.id?0:-1} onClick={()=>setAba(item.id)} onKeyDown={e=>{
                const n=e.key==='ArrowRight'?(i+1)%abas.length:e.key==='ArrowLeft'?(i+abas.length-1)%abas.length:e.key==='Home'?0:e.key==='End'?abas.length-1:null
                if(n!==null){e.preventDefault();setAba(abas[n].id);document.getElementById('cf-tab-'+abas[n].id)?.focus()}
              }}><item.Icon size={17} aria-hidden="true"/><span>{item.label}</span></button>)}
            </div>
            <section key={aba} id="cf-tab-painel" className="cf-editor-painel" role="tabpanel" aria-labelledby={'cf-tab-'+aba}>
            {aba==='aparencia'&&<>
            <div className="cf-editor-visual">
              <div className="cf-editor-capa">
                {capaAtual && <ImagemProtegida src={capaAtual} tamanho={640} alt="Prévia da capa" style={{objectPosition:'center '+rascunho.posicao_capa+'%'}}/>}
                <div className="cf-capa-acoes">
                  <label className="cf-media-icon" data-tooltip="Escolher capa"><ImagePlus size={20}/><span className="sr-only">Escolher capa</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher imagem de capa" onChange={ev=>{selecionar(ev.target.files?.[0]??null,'capa');ev.target.value=''}}/></label>
                  {(capa.arquivo||rascunho.capa_path)&&<><button type="button" className="cf-media-icon" data-tooltip="Ajustar capa" aria-label="Ajustar capa" onClick={()=>void reajustar('capa')}><Crop size={20}/></button><button type="button" className="cf-media-icon" data-tooltip="Remover capa" aria-label="Remover capa" onClick={()=>{delete originais.current.capa;capa.selecionar(null);setRascunho(p=>({...p,capa_path:null,posicao_capa:50}))}}><X size={20}/></button></>}
                </div>
              </div>
              <div className="cf-editor-avatar" data-moldura={complementos.moldura}>
                {fotoAtual?<ImagemProtegida src={fotoAtual} tamanho={192} alt="Prévia da foto de perfil"/>:<span aria-hidden="true">{(nome.trim()||nomeAtual).charAt(0).toUpperCase()}</span>}
                <label className="cf-upload-icon" data-tooltip="Escolher foto"><Camera size={20}/><span className="sr-only">Escolher foto de perfil</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto de perfil" onChange={ev=>{selecionar(ev.target.files?.[0]??null,'avatar');ev.target.value=''}}/></label>
              </div>

            </div>
            <div className="cf-editor-identidade">
              <strong>{nome.trim()||nomeAtual}<SeloVerificado nivel={selos[formando.id]}/></strong>{username&&<span>@{username}</span>}{!administrador&&<span>{formando.curso}</span>}
            </div>
            <div className="cf-editor-campos">
              <MidiasModeracao direto={direto} bucket={bucket} selecionar={(item)=>{if(item.destino==='avatar'){setAvatarEditado(true);avatar.selecionar(null);setRascunho(p=>({...p,avatar_path:item.caminho}))}else{capa.selecionar(null);setRascunho(p=>({...p,capa_path:item.caminho,posicao_capa:50}))}}}/>
              <fieldset className="cf-molduras"><legend>Moldura da foto</legend><div className="cf-molduras-grid">{moldurasPerfil.map(m=><label className="cf-moldura-opcao" key={m.valor} data-selecionada={complementos.moldura===m.valor}><input type="radio" name="cf-moldura" checked={complementos.moldura===m.valor} onChange={()=>alterarComplemento('moldura',m.valor)}/><span className="cf-moldura-amostra" data-moldura={m.valor}><UserRound size={21}/></span><span>{m.nome}</span></label>)}</div></fieldset>
            </div></>}
            {aba==='sobre'&&<div className="cf-editor-campos">
              <div className="cf-field"><label htmlFor="cf-nome">Nome de exibição {nomeBloqueado&&<LockKeyhole size={15}/>}</label><input id="cf-nome" type="text" autoComplete="name" maxLength={Math.max(50,nomeAtual.length)} required value={nome} readOnly={nomeBloqueado} onChange={ev=>setNome(ev.target.value)} aria-describedby="cf-nome-regra"/><div className="cf-field-info"><p id="cf-nome-regra">{nomeBloqueado&&proximoNome?'Disponível a partir de '+proximoNome.toLocaleString('pt-BR',{timeZone:'America/Bahia',dateStyle:'short',timeStyle:'short'}):'Você pode alterá-lo a cada 14 dias.'}</p><span>{nome.length}/50</span></div></div>
            <div className="cf-field"><label htmlFor="cf-username">Nome de usuário</label><div className="cf-username-input"><span aria-hidden="true">@</span><input id="cf-username" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={24} value={username} onChange={ev=>setUsername(ev.target.value.toLowerCase().replace(/^@/,''))} placeholder="seu_usuario" aria-describedby="cf-username-info"/></div><p id="cf-username-info" className="cf-field-info">3 a 24 caracteres: letras, números e sublinhado. Deve ser único.</p></div>
            <div className="cf-bio-field"><label htmlFor="cf-bio">Biografia</label><textarea id="cf-bio" rows={3} maxLength={300} value={rascunho.bio??formando.mensagem?.slice(0,300)??''} onChange={e=>setRascunho(p=>({...p,bio:e.target.value}))} placeholder="Conte um pouco sobre você…" /><p>{(rascunho.bio??formando.mensagem?.slice(0,300)??'').length}/300</p></div>
              {camposDetalhes.map(c=><div className="cf-field" key={c.id}><label htmlFor={'cf-extra-'+c.id}>{c.label}</label><input id={'cf-extra-'+c.id} maxLength={c.max} value={complementos[c.id]} placeholder={c.placeholder} onChange={e=>alterarComplemento(c.id,e.target.value)}/></div>)}
            </div>}
            {aba==='links'&&<div className="cf-editor-campos">
              <p className="cf-field-info">Adicione seus perfis e portfólio. Os links são opcionais.</p>
              {camposLinks.map(c=><div className="cf-field" key={c.id}><label htmlFor={'cf-link-'+c.id}>{c.label}</label>{c.prefixo&&<span className="cf-link-prefixo">{c.prefixo}</span>}<input id={'cf-link-'+c.id} type="text" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={c.max} value={complementos[c.id]} placeholder={c.placeholder} onChange={e=>alterarComplemento(c.id,e.target.value.trimStart())}/></div>)}
            </div>}
            {aba==='privacidade'&&<div className="cf-editor-campos">
              <label className="cf-admin-publicar"><input type="checkbox" checked={complementos.mostrar_detalhes} onChange={e=>alterarComplemento('mostrar_detalhes',e.target.checked)}/><span><strong>Exibir informações adicionais</strong><small>Cargo, instituição, interesses e frase no perfil visível.</small></span></label>
              <label className="cf-admin-publicar"><input type="checkbox" checked={complementos.mostrar_links} onChange={e=>alterarComplemento('mostrar_links',e.target.checked)}/><span><strong>Exibir links sociais</strong><small>Permitir que contas verificadas acessem seus links.</small></span></label>
            {administrador&&<label className="cf-admin-publicar"><input type="checkbox" checked={publicar} onChange={ev=>setPublicar(ev.target.checked)}/><span><strong>Publicar meu perfil</strong><small>Contas verificadas poderão encontrar e seguir seu perfil. Seu e-mail e nascimento permanecem privados.</small></span></label>}
            <div className="cf-field"><label htmlFor="cf-nascimento"><Cake size={17} aria-hidden="true"/> Data de nascimento</label><input id="cf-nascimento" type="date" autoComplete="bday" min="1900-01-01" max={hoje} value={nascimento} onChange={ev=>setNascimento(ev.target.value)}/><p className="cf-field-info">Opcional. Visível apenas na sua conta.</p>{nascimento&&<button type="button" className="cf-remover-data" onClick={()=>setNascimento('')}>Remover data</button>}</div>
              <p className="cf-field-info">Sua biografia e relações sociais mantêm as regras de visibilidade atuais. Nascimento e e-mail continuam privados.</p>
            </div>}
            </section>
          </fieldset>}
        </div>
      </form>}
    </dialog>,document.body)}
  </>
}

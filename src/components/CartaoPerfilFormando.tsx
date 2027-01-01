import SeloVerificado from './SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useState, type ReactNode } from 'react'
import { GraduationCap, CalendarDays } from 'lucide-react'
import { formatarEntradaCelevari } from '../lib/entradaCelevari'
import { useAvatarConta } from '../context/AvatarContaContext'
import ImagemProtegida from './ImagemProtegida'
import VisualizadorMidiaPerfil from './VisualizadorMidiaPerfil'
import { avatarOficial, imagemPerfil, bucketPerfil, bucketPerfilAdmin, type FormandoBase, type Personalizacao } from '../lib/perfilFormando'
import '../styles/perfil-formando.css'

export default function CartaoPerfilFormando({ formando, perfil, compacto = false, acoes, previaAvatar, previaCapa, ocultarAvatar = false, ocultarCapa = false, detalhePrivado, social, administrador=false }: {
  formando: FormandoBase; perfil?: Personalizacao | null; compacto?: boolean; acoes?: ReactNode;
  previaAvatar?: string; previaCapa?: string; ocultarAvatar?: boolean; ocultarCapa?: boolean; detalhePrivado?: ReactNode; social?: ReactNode; administrador?:boolean
}) {
  const selos=useSelosVerificados([formando.id])
  const bucket=administrador?bucketPerfilAdmin:bucketPerfil
  const conta=useAvatarConta()
  const avatar = previaAvatar || (!ocultarAvatar ? (conta.perfilId===formando.id ? conta.foto : avatarOficial(perfil?.avatar_path, formando.id, formando.foto_url,bucket)) : null)
  const capa = previaCapa || (!ocultarCapa ? imagemPerfil(perfil?.capa_path, formando.id,bucket) : null)
  const nome=perfil?.nome_exibicao ?? formando.nome
  const [visualizar, setVisualizar] = useState<'avatar' | 'capa' | null>(null)
  const midia = visualizar === 'avatar' ? avatar : visualizar === 'capa' ? capa : null
  const entrada=formatarEntradaCelevari(formando.entrada)
  return <article className={'cf-perfil' + (compacto ? ' cf-compacto' : '')}>
    <div className="cf-capa">
      {capa && (compacto ? <ImagemProtegida src={capa} tamanho={640} alt="" loading="lazy" className="cf-capa-img" style={{ objectPosition: 'center ' + (perfil?.posicao_capa ?? 50) + '%' }} /> :
        <button type="button" className="cf-media-expandir" aria-haspopup="dialog" aria-label={'Ampliar banner de ' + nome} onClick={() => setVisualizar('capa')}>
          <ImagemProtegida src={capa} tamanho={1280} fetchPriority="high" alt="" className="cf-capa-img" style={{ objectPosition: 'center ' + (perfil?.posicao_capa ?? 50) + '%' }} />
        </button>)}
    </div>
    <div className="cf-corpo">
      <div className="cf-topo">
        <div className="cf-avatar">
          {avatar ? (compacto ? <ImagemProtegida src={avatar} tamanho={192} alt={'Foto de ' + nome} className="cf-avatar-img" loading="lazy" /> :
            <button type="button" className="cf-media-expandir" aria-haspopup="dialog" aria-label={'Ampliar foto de ' + nome} onClick={() => setVisualizar('avatar')}>
              <ImagemProtegida src={avatar} tamanho={192} fetchPriority="high" alt="" className="cf-avatar-img" />
            </button>) : <span aria-hidden="true">{nome.charAt(0).toUpperCase()}</span>}
        </div>
        {acoes && <div className="cf-acoes">{acoes}</div>}
      </div>
      {compacto ? <h2 className="cf-nome">{nome}<SeloVerificado nivel={selos[formando.id]}/></h2> : <h1 className="cf-nome">{nome}<SeloVerificado nivel={selos[formando.id]}/></h1>}
      {(perfil?.username ?? formando.username) && <p className="cf-username">@{perfil?.username ?? formando.username}</p>}
      {!compacto && (perfil?.bio ?? formando.mensagem)?.trim() && <p className="cf-bio">{perfil?.bio ?? formando.mensagem}</p>}
      <div className="cf-metadados">
        {!administrador&&<p className="cf-curso"><GraduationCap size={16} aria-hidden="true"/><span>{formando.curso}</span></p>}
        {!compacto && entrada && <p className="cf-entrada"><CalendarDays size={16} aria-hidden="true"/> Desde {entrada}</p>}
        {!compacto && detalhePrivado && <div className="cf-detalhe-privado">{detalhePrivado}</div>}
      </div>
      {!compacto && social && <div className="cf-social-slot">{social}</div>}
    </div>
    {!compacto && midia && visualizar && <VisualizadorMidiaPerfil key={visualizar + ':' + midia} src={midia}
      titulo={(visualizar === 'avatar' ? 'Foto de ' : 'Banner de ') + nome}
      fechar={() => setVisualizar(null)} />}
  </article>
}

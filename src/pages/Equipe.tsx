import { useAvatarConta } from '../context/AvatarContaContext'
import SeloVerificado from '../components/SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useEffect,useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { imagemPerfil,bucketPerfilAdmin } from '../lib/perfilFormando'
import ImagemProtegida from '../components/ImagemProtegida'
import Skeleton from '../components/Skeleton'
import '../styles/diretorio-formandos.css'
type Pessoa={id:string;nome:string;username:string|null;bio:string|null;avatar_path:string|null}
export default function Equipe(){
  const conta=useAvatarConta()
  const [pessoas,setPessoas]=useState<Pessoa[]>([])
  const selos=useSelosVerificados(pessoas.map(p=>p.id))
  const [loading,setLoading]=useState(true)
  const [erro,setErro]=useState(false)
  useEffect(()=>{
    let ativo=true
    async function carregar(){
      try{
        const todos:Pessoa[]=[]
        for(let inicio=0;ativo;inicio+=200){
          const {data,error}=await supabase.rpc('admin_perfis_publicos').order('nome').order('id').range(inicio,inicio+199)
          if(error)throw error
          const lote:Pessoa[]=data??[]
          todos.push(...lote)
          if(lote.length<200)break
        }
        if(ativo)setPessoas(todos)
      }catch{if(ativo)setErro(true)}
      finally{if(ativo)setLoading(false)}
    }
    void carregar();return()=>{ativo=false}
  },[])
  return <main className="cv-diretorio min-h-screen"><section className="cv-diretorio-conteudo">
    <header className="cv-diretorio-header"><div><h1>Equipe Celevari</h1><Link className="cv-diretorio-equipe" to="/formandos">Nossos formandos</Link></div></header>
    {loading?<Skeleton className="h-24 w-full"/>:erro?<p role="alert">Não foi possível carregar a equipe.</p>:!pessoas.length?<p className="py-12 text-center">Nenhum perfil da equipe publicado ainda.</p>:<ul className="cv-diretorio-lista" aria-label="Equipe Celevari">{pessoas.map(p=>{
      const avatar=conta.perfilId===p.id?conta.foto:imagemPerfil(p.avatar_path,p.id,bucketPerfilAdmin)
      return <li className="cv-diretorio-item" key={p.id}><div className="cv-diretorio-avatar">{avatar?<ImagemProtegida tamanho={192} src={avatar} alt="" loading="lazy"/>:<span aria-hidden="true">{p.nome.charAt(0).toUpperCase()}</span>}</div><div className="cv-diretorio-identidade"><h2>{p.nome}<SeloVerificado nivel={selos[p.id]}/></h2>{p.username&&<p className="cv-diretorio-username">@{p.username}</p>}{p.bio&&<p className="cv-diretorio-bio">{p.bio}</p>}</div><Link className="cv-diretorio-acessar" to={'/equipe/'+p.id} aria-label={'Acessar perfil de '+p.nome}>Acessar</Link></li>
    })}</ul>}
  </section></main>
}

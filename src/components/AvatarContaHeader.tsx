import ImagemProtegida from './ImagemProtegida'
import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { useAvatarConta } from '../context/AvatarContaContext'

function FotoConta({foto}:{foto:string|null}) {
  const [carregada, setCarregada] = useState(false)
  const [falhou, setFalhou] = useState(false)
  return <span className="cv-header-avatar" aria-hidden="true">
    {!carregada && <UserRound size={19} strokeWidth={1.8} />}
    {foto && !falhou && <ImagemProtegida src={foto} tamanho={192} fetchPriority="high" alt="" width={30} height={30} className="cv-header-avatar-image"
      referrerPolicy="no-referrer" data-loaded={carregada} onLoad={()=>setCarregada(true)}
      onUnavailable={()=>{setCarregada(false);setFalhou(true)}} onError={()=>{setCarregada(false);setFalhou(true)}}/>}
  </span>
}

export default function AvatarContaHeader() {
  const {foto}=useAvatarConta()
  return <FotoConta key={foto??'sem-foto'} foto={foto}/>
}

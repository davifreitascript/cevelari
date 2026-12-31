import { createContext, useContext } from 'react'
export interface AvatarConta {
  perfilId: string | null
  nome: string | null
  foto: string | null
  path: string | null
  pronto: boolean
}
export const avatarVazio: AvatarConta = {perfilId:null,nome:null,foto:null,path:null,pronto:false}
export const AvatarContaContext = createContext<AvatarConta & { atualizar: (confirmado?: {perfilId:string;path:string|null}) => void }>({...avatarVazio, atualizar:()=>{}})
export function useAvatarConta() { return useContext(AvatarContaContext) }

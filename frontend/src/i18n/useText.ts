import { createContext, useContext } from 'react'
import { words } from './km'

export const Khmer = createContext(false)
export function useText() {
  const kh = useContext(Khmer)
  return (en: string, km?: string) => (kh ? km || words[en] || en : en)
}

export function roleName(role: string) {
  return role === 'Admin' ? 'Administrator' : role
}

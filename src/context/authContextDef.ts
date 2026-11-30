import { createContext } from 'react'
import type { User } from '../types/trilha'

export interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  loginWithCognito: (idToken: string) => void
  updateUser: (updatedData: Partial<User>) => void
  logout: () => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)

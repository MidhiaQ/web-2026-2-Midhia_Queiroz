import React, { useEffect, useState } from 'react'
import type { User } from '../types/trilha'
import { AuthContext } from './authContextDef'
import { getCognitoIdToken, getCurrentCognitoUser, logoutCognito, userFromCognitoIdToken } from '../services/cognitoAuth'

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => getCurrentCognitoUser())

  useEffect(() => {
    void getCognitoIdToken()
      .then((idToken) => setUser(userFromCognitoIdToken(idToken)))
      .catch(() => setUser(null))
  }, [])

  const loginWithCognito = (idToken: string) => {
    setUser(userFromCognitoIdToken(idToken))
  }

  const updateUser = (updatedData: Partial<User>) => {
    setUser((previous) => previous ? { ...previous, ...updatedData } : null)
  }

  const logout = () => {
    setUser(null)
    logoutCognito()
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, loginWithCognito, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

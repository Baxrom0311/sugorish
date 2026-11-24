import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler } from '@/lib/api'

interface AuthState {
  isAdmin: boolean
  authRequired: boolean
  ready: boolean
  loginOpen: boolean
  openLogin: () => void
  closeLogin: () => void
  login: (password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

/** Ko'rish hamma uchun ochiq. Admin bo'lgandagina boshqarish va sozlamalarni o'zgartirish mumkin. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false)
  const [authRequired, setAuthRequired] = useState(true)
  const [ready, setReady] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)

  const openLogin = useCallback(() => setLoginOpen(true), [])

  useEffect(() => {
    // Sessiya tugagan bo'lsa (401): admin holatini tushirib, kirish oynasini ochamiz
    setUnauthorizedHandler(() => {
      setIsAdmin(false)
      setLoginOpen(true)
    })
    api
      .get<{ auth_required: boolean; authenticated: boolean }>('/auth/me')
      .then((r) => {
        setAuthRequired(r.auth_required)
        setIsAdmin(r.authenticated && r.auth_required)
      })
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])

  const login = async (password: string) => {
    await api.post('/auth/login', { password })
    setIsAdmin(true)
    setLoginOpen(false)
  }
  const logout = async () => {
    await api.post('/auth/logout')
    setIsAdmin(false)
  }

  return (
    <AuthContext.Provider value={{ isAdmin, authRequired, ready, loginOpen, openLogin, closeLogin: () => setLoginOpen(false), login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider kerak')
  return ctx
}

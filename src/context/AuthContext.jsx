import { createContext, useContext, useState, useEffect } from 'react'
import api from '../utils/api'

const AuthContext = createContext(null)
const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://edtekstorebackend.onrender.com'

export const AuthProvider = ({ children }) => {
  const [user, setUser]             = useState(null)
  const [loading, setLoading]       = useState(true)
  const [mustResetPassword, setMustReset] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`
      api.get('/auth/me')
        .then(res => {
          setUser(res.data.user)
          setMustReset(!!res.data.user?.isTempPassword)
        })
        .catch(() => {
          localStorage.removeItem('token')
          delete api.defaults.headers.common['Authorization']
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (email, password) => {
    const res  = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password })
    })
    const data = await res.json()
    if (!res.ok) {
      const err = new Error(data.message || 'Login failed')
      err.response = { data }
      err.code = data.code
      throw err
    }
    localStorage.setItem('token', data.token)
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`
    setUser(data.user)
    setMustReset(!!data.mustResetPassword || !!data.user?.isTempPassword)
    return data
  }

  const logout = () => {
    localStorage.removeItem('token')
    delete api.defaults.headers.common['Authorization']
    setUser(null)
    setMustReset(false)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, mustResetPassword, setMustReset }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}

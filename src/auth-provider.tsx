import { AuthUser } from '@/types/auth'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react'

interface AuthContextType {
  currentUser: AuthUser | null
  isPending: boolean
  isAuthenticated: boolean
  refreshCurrentUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [isPending, setIsPending] = useState(true)

  const isAuthenticated = currentUser !== null

  const refreshToken = async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/refresh-token', {
        method: 'GET',
        credentials: 'include', // Include cookies for session-based auth
      })

      if (response.ok) {
        const data = await response.json()
        console.log('Token refreshed successfully:', data.message)
        return true
      }

      return false
    } catch (error) {
      console.error('Error refreshing token:', error)
      return false
    }
  }

  const fetchCurrentUser = async (): Promise<AuthUser | null> => {
    try {
      const response = await fetch('/api/profile', {
        credentials: 'include', // Include cookies for session-based auth
      })

      if (response.ok) {
        const user = await response.json()
        return user
      }

      return null
    } catch (error) {
      console.error('Error fetching current user:', error)
      return null
    }
  }

  const refreshCurrentUser = async () => {
    const cookies = document.cookie
    console.log('cookies -->', cookies)
    setIsPending(true)
    try {
      // First refresh the token to ensure it's valid and up-to-date
      const tokenRefreshed = await refreshToken()
      
      if (tokenRefreshed) {
        // Then fetch the current user with the fresh token
        const user = await fetchCurrentUser()
        setCurrentUser(user)
      } else {
        // If token refresh failed, clear the user
        setCurrentUser(null)
      }
    } catch (error) {
      console.error('Error refreshing current user:', error)
      setCurrentUser(null)
    } finally {
      setIsPending(false)
    }
  }

  // Fetch current user on mount
  useEffect(() => {
    const initializeUser = async () => {
      setIsPending(true)
      try {
        const user = await fetchCurrentUser()
        setCurrentUser(user)
      } catch (error) {
        console.error('Error fetching current user on mount:', error)
        setCurrentUser(null)
      } finally {
        setIsPending(false)
      }
    }

    initializeUser()
  }, [])

  const value: AuthContextType = {
    currentUser,
    isPending,
    isAuthenticated,
    refreshCurrentUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

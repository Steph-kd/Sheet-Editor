import { create } from 'zustand'
import {
  type LocalUser,
  signUp as supabaseSignUp,
  signIn as supabaseSignIn,
  signOut as supabaseSignOut,
  resendVerificationEmail as supabaseResend,
  sendResetPasswordEmail as supabaseSendReset,
  updatePassword as supabaseUpdatePassword,
  getCurrentUser,
  onAuthStateChange,
} from '@/services/supabase'

interface AuthState {
  user: LocalUser | null
  isLoading: boolean
  error: string | null
  isAuthenticated: boolean
  isEmailVerified: boolean

  login: (email: string, password: string) => Promise<boolean>
  register: (email: string, password: string) => Promise<boolean>
  resendVerification: (email: string) => Promise<boolean>
  logout: () => Promise<void>
  sendResetEmail: (email: string) => Promise<boolean>
  resetPassword: (newPassword: string) => Promise<boolean>
  changePasswordAndGlobalSignOut: (newPassword: string) => Promise<boolean>
  initAuth: () => Promise<void>
  clearError: () => void
  getCurrentUserId: () => string | null
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: false,
  error: null,
  isAuthenticated: false,
  isEmailVerified: false,

  login: async (email, password) => {
    set({ isLoading: true, error: null })
    const result = await supabaseSignIn(email, password)
    if (result.success) {
      const user = await getCurrentUser()
      set({ user, isAuthenticated: !!user, isEmailVerified: user?.emailVerified ?? false, isLoading: false })
      return true
    }
    set({ error: result.error, isLoading: false })
    return false
  },

  register: async (email, password) => {
    set({ isLoading: true, error: null })
    const result = await supabaseSignUp(email, password)
    if (result.success) {
      set({ isLoading: false })
      return true
    }
    set({ error: result.error, isLoading: false })
    return false
  },

  resendVerification: async (email) => {
    set({ isLoading: true, error: null })
    const result = await supabaseResend(email)
    if (result.success) {
      set({ isLoading: false })
      return true
    }
    set({ error: result.error, isLoading: false })
    return false
  },

  logout: async () => {
    set({ isLoading: true })
    await supabaseSignOut('local')
    set({ user: null, isAuthenticated: false, isEmailVerified: false, isLoading: false, error: null })
  },

  sendResetEmail: async (email) => {
    set({ isLoading: true, error: null })
    const result = await supabaseSendReset(email)
    if (result.success) {
      set({ isLoading: false })
      return true
    }
    set({ error: result.error, isLoading: false })
    return false
  },

  resetPassword: async (newPassword) => {
    set({ isLoading: true, error: null })
    const result = await supabaseUpdatePassword(newPassword)
    if (result.success) {
      set({ isLoading: false })
      return true
    }
    set({ error: result.error, isLoading: false })
    return false
  },

  changePasswordAndGlobalSignOut: async (newPassword) => {
    set({ isLoading: true, error: null })
    const updateResult = await supabaseUpdatePassword(newPassword)
    if (!updateResult.success) {
      set({ error: updateResult.error, isLoading: false })
      return false
    }
    await supabaseSignOut('global')
    set({ user: null, isAuthenticated: false, isEmailVerified: false, isLoading: false, error: null })
    return true
  },

  initAuth: async () => {
    set({ isLoading: true })
    const user = await getCurrentUser()
    set({ user, isAuthenticated: !!user, isEmailVerified: user?.emailVerified ?? false, isLoading: false })
  },

  clearError: () => set({ error: null }),

  getCurrentUserId: () => {
    const { user } = get()
    return user?.id ?? null
  },
}))

export function useAuthSubscription() {
  const initAuth = useAuthStore(s => s.initAuth)

  const setup = () => {
    const subscription = onAuthStateChange((_event, session) => {
      if (session?.user) {
        useAuthStore.setState({
          user: {
            id: session.user.id,
            email: session.user.email ?? '',
            emailVerified: !!session.user.email_confirmed_at,
          },
          isAuthenticated: true,
          isEmailVerified: !!session.user.email_confirmed_at,
        })
      } else {
        useAuthStore.setState({
          user: null,
          isAuthenticated: false,
          isEmailVerified: false,
        })
      }
    })
    return subscription
  }

  return { initAuth, setup }
}

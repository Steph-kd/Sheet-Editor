import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { setSessionFromToken } from '@/services/supabase'
import { useAuthStore } from '@/stores/useAuthStore'
import { CheckCircle, XCircle, Loader2, Eye, EyeOff } from 'lucide-react'

const ResetPassword: React.FC = () => {
  const navigate = useNavigate()
  const resetPassword = useAuthStore(s => s.resetPassword)
  const isLoading = useAuthStore(s => s.isLoading)
  const error = useAuthStore(s => s.error)
  const clearError = useAuthStore(s => s.clearError)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState('')
  const [success, setSuccess] = useState(false)
  const [tokenReady, setTokenReady] = useState(false)

  useEffect(() => {
    const processToken = async () => {
      let accessToken = ''
      let refreshToken = ''

      const hash = window.location.hash.substring(1)
      const hashParams = new URLSearchParams(hash)
      accessToken = hashParams.get('access_token') || ''
      refreshToken = hashParams.get('refresh_token') || ''

      if (!accessToken) {
        const searchParams = new URLSearchParams(window.location.search)
        accessToken = searchParams.get('access_token') || ''
        refreshToken = searchParams.get('refresh_token') || ''
      }

      if (!accessToken) {
        setLocalError('重置链接无效或已过期，请重新申请')
        return
      }

      const result = await setSessionFromToken(accessToken, refreshToken)
      if (result.success) {
        setTokenReady(true)
      } else {
        setLocalError(result.error || '重置链接无效，请重新申请')
      }
    }
    processToken()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError()
    setLocalError('')

    if (newPassword.length < 6) {
      setLocalError('密码至少6位')
      return
    }
    if (newPassword !== confirmPassword) {
      setLocalError('两次输入的密码不一致')
      return
    }

    const ok = await resetPassword(newPassword)
    if (ok) {
      setSuccess(true)
      setTimeout(() => navigate('/login', { replace: true }), 2000)
    }
  }

  const displayError = localError || error

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4 text-center">
          <CheckCircle size={40} className="text-green-500 mx-auto mb-4" />
          <p className="text-body text-sm">密码重置成功！正在跳转到登录页...</p>
        </div>
      </div>
    )
  }

  if (!tokenReady && !localError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4 text-center">
          <Loader2 size={40} className="animate-spin text-primary mx-auto mb-4" />
          <p className="text-body text-sm">正在验证重置链接...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg">
      <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4">
        <h1 className="text-xl font-semibold text-title text-center mb-6">重置密码</h1>
        {localError && !tokenReady ? (
          <div className="text-center">
            <XCircle size={40} className="text-red-500 mx-auto mb-4" />
            <p className="text-body text-sm mb-4">{localError}</p>
            <button onClick={() => navigate('/forget-password')} className="text-primary text-sm hover:underline">重新申请重置</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {displayError && <p className="text-red-500 text-xs text-center">{displayError}</p>}
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="新密码（至少6位）"
                className="w-full px-4 py-3 border border-divider rounded-btn text-sm text-body focus:outline-none focus:border-primary transition-colors"
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-weak hover:text-aux">
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="确认新密码"
              className="w-full px-4 py-3 border border-divider rounded-btn text-sm text-body focus:outline-none focus:border-primary transition-colors"
              required
            />
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-primary text-white text-sm font-medium rounded-btn hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? '重置中...' : '重置密码'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default ResetPassword

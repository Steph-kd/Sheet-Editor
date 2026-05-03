import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/useAuthStore'
import { CheckCircle, Eye, EyeOff } from 'lucide-react'

const ChangePassword: React.FC = () => {
  const navigate = useNavigate()
  const changePasswordAndGlobalSignOut = useAuthStore(s => s.changePasswordAndGlobalSignOut)
  const isLoading = useAuthStore(s => s.isLoading)
  const error = useAuthStore(s => s.error)
  const clearError = useAuthStore(s => s.clearError)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState('')
  const [success, setSuccess] = useState(false)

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

    const ok = await changePasswordAndGlobalSignOut(newPassword)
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
          <p className="text-body text-sm">密码修改成功！已全局登出，请重新登录</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg">
      <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4">
        <h1 className="text-xl font-semibold text-title text-center mb-6">修改密码</h1>
        <p className="text-weak text-xs text-center mb-4">修改密码后将全局登出所有设备</p>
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
            {isLoading ? '修改中...' : '修改密码并全局登出'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ChangePassword

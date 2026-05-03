import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/useAuthStore'
import { Eye, EyeOff, Mail } from 'lucide-react'

const Register: React.FC = () => {
  const navigate = useNavigate()
  const register = useAuthStore(s => s.register)
  const resendVerification = useAuthStore(s => s.resendVerification)
  const isLoading = useAuthStore(s => s.isLoading)
  const error = useAuthStore(s => s.error)
  const clearError = useAuthStore(s => s.clearError)
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState('')
  const [registered, setRegistered] = useState(false)
  const [resendSent, setResendSent] = useState(false)

  if (isAuthenticated) {
    navigate('/', { replace: true })
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError()
    setLocalError('')

    if (password.length < 6) {
      setLocalError('密码至少6位')
      return
    }
    if (password !== confirmPassword) {
      setLocalError('两次输入的密码不一致')
      return
    }

    const ok = await register(email, password)
    if (ok) setRegistered(true)
  }

  const handleResend = async () => {
    clearError()
    const ok = await resendVerification(email)
    if (ok) setResendSent(true)
  }

  const displayError = localError || error

  if (registered) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4 text-center">
          <Mail size={40} className="text-primary mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-title mb-2">注册成功</h2>
          <p className="text-weak text-sm mb-4">验证邮件已发送到 {email}，请查收并点击验证链接</p>
          {resendSent ? (
            <p className="text-green-500 text-xs mb-4">验证邮件已重新发送</p>
          ) : (
            <button onClick={handleResend} disabled={isLoading} className="text-primary text-xs hover:underline mb-4 disabled:opacity-50">
              没收到？重新发送验证邮件
            </button>
          )}
          <button onClick={() => navigate('/login')} className="text-primary text-sm font-medium hover:underline block">前往登录</button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg">
      <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4">
        <h1 className="text-xl font-semibold text-title text-center mb-6">注册</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          {displayError && <p className="text-red-500 text-xs text-center">{displayError}</p>}
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="邮箱地址"
            className="w-full px-4 py-3 border border-divider rounded-btn text-sm text-body focus:outline-none focus:border-primary transition-colors"
            required
          />
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="密码（至少6位）"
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
            placeholder="确认密码"
            className="w-full px-4 py-3 border border-divider rounded-btn text-sm text-body focus:outline-none focus:border-primary transition-colors"
            required
          />
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 bg-primary text-white text-sm font-medium rounded-btn hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? '注册中...' : '注册'}
          </button>
        </form>
        <div className="mt-4 text-center space-y-2">
          <Link to="/login" className="text-primary text-xs hover:underline block">已有账号？登录</Link>
          <Link to="/" className="text-weak text-xs hover:underline block">游客模式继续使用</Link>
        </div>
      </div>
    </div>
  )
}

export default Register

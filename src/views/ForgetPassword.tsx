import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '@/stores/useAuthStore'
import { Mail, CheckCircle } from 'lucide-react'

const ForgetPassword: React.FC = () => {
  const sendResetEmail = useAuthStore(s => s.sendResetEmail)
  const isLoading = useAuthStore(s => s.isLoading)
  const error = useAuthStore(s => s.error)
  const clearError = useAuthStore(s => s.clearError)
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  if (isAuthenticated) {
    window.location.href = '/'
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError()
    const ok = await sendResetEmail(email)
    if (ok) setSent(true)
  }

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4 text-center">
          <CheckCircle size={40} className="text-green-500 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-title mb-2">邮件已发送</h2>
          <p className="text-weak text-sm mb-4">重置密码邮件已发送到 {email}，请查收</p>
          <Link to="/login" className="text-primary text-sm hover:underline">返回登录</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg">
      <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4">
        <h1 className="text-xl font-semibold text-title text-center mb-6">忘记密码</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-red-500 text-xs text-center">{error}</p>}
          <div className="text-center mb-2">
            <Mail size={32} className="text-weak mx-auto" />
          </div>
          <p className="text-weak text-xs text-center">输入注册时的邮箱，我们将发送重置密码链接</p>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="邮箱地址"
            className="w-full px-4 py-3 border border-divider rounded-btn text-sm text-body focus:outline-none focus:border-primary transition-colors"
            required
          />
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 bg-primary text-white text-sm font-medium rounded-btn hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? '发送中...' : '发送重置邮件'}
          </button>
        </form>
        <div className="mt-4 text-center space-y-2">
          <Link to="/login" className="text-primary text-xs hover:underline block">返回登录</Link>
          <Link to="/" className="text-weak text-xs hover:underline block">游客模式继续使用</Link>
        </div>
      </div>
    </div>
  )
}

export default ForgetPassword

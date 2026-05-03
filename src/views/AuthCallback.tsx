import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { setSessionFromToken } from '@/services/supabase'
import { useAuthStore } from '@/stores/useAuthStore'
import { CheckCircle, XCircle, Loader2 } from 'lucide-react'

const AuthCallback: React.FC = () => {
  const navigate = useNavigate()
  const initAuth = useAuthStore(s => s.initAuth)
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const processCallback = async () => {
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
        setStatus('error')
        setErrorMsg('未找到有效的验证信息，请重新点击邮件中的链接')
        return
      }

      const result = await setSessionFromToken(accessToken, refreshToken)
      if (result.success) {
        await initAuth()
        setStatus('success')
        setTimeout(() => navigate('/', { replace: true }), 1500)
      } else {
        setStatus('error')
        setErrorMsg(result.error || '邮箱验证失败，请重试')
      }
    }
    processCallback()
  }, [navigate, initAuth])

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg">
      <div className="bg-white rounded-2xl shadow-card p-8 max-w-md w-full mx-4 text-center">
        {status === 'loading' && (
          <>
            <Loader2 size={40} className="animate-spin text-primary mx-auto mb-4" />
            <p className="text-body text-sm">正在验证邮箱...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle size={40} className="text-green-500 mx-auto mb-4" />
            <p className="text-body text-sm">邮箱验证成功！正在跳转...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle size={40} className="text-red-500 mx-auto mb-4" />
            <p className="text-body text-sm mb-4">{errorMsg}</p>
            <button onClick={() => navigate('/login')} className="text-primary text-sm hover:underline">返回登录</button>
          </>
        )}
      </div>
    </div>
  )
}

export default AuthCallback

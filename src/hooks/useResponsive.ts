import { useEffect } from 'react'
import { useUIStore } from '@/stores/useUIStore'

export function useResponsive() {
  useEffect(() => {
    const check = () => {
      useUIStore.getState().setIsMobile(window.innerWidth < 768)
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
}

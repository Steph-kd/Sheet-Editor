import { useState, useEffect } from 'react'
import { isSyncEnabled } from '@/utils/syncSwitch'

interface PrivateModeResult {
  isPrivateMode: boolean
  isDetected: boolean
}

export function usePrivateModeDetection(): PrivateModeResult {
  const [result, setResult] = useState<PrivateModeResult>({
    isPrivateMode: false,
    isDetected: false,
  })

  useEffect(() => {
    if (!isSyncEnabled()) return
    detectPrivateMode().then((detected) => {
      setResult({
        isPrivateMode: detected,
        isDetected: true,
      })
    })
  }, [])

  return result
}

async function detectPrivateMode(): Promise<boolean> {
  try {
    const dbRequest = indexedDB.open('private-mode-detection-test')
    return new Promise((resolve) => {
      dbRequest.onerror = () => {
        resolve(true)
      }
      dbRequest.onsuccess = () => {
        const db = dbRequest.result
        try {
          db.transaction('test', 'readwrite')
          resolve(false)
        } catch {
          resolve(true)
        } finally {
          db.close()
          indexedDB.deleteDatabase('private-mode-detection-test')
        }
      }
      dbRequest.onupgradeneeded = () => {
        const db = dbRequest.result
        if (!db.objectStoreNames.contains('test')) {
          db.createObjectStore('test')
        }
      }
    })
  } catch {
    return false
  }
}

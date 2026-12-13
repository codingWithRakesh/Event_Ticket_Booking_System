import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'
import { useSession } from '../store'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL })

api.interceptors.request.use((config) => {
  const { token } = useSession.getState()
  if (token) config.headers.Authorization = 'Bearer ' + token
  return config
})

api.interceptors.response.use(
  (response) => response.data.data,
  (error) => {
    const { token, logout } = useSession.getState()
    if (
      error.response?.status === 401 &&
      token &&
      error.config.headers.Authorization === 'Bearer ' + token
    ) {
      logout()
    }
    const body = error.response?.data
    const field = body?.errors?.[0]?.path?.[0]
    const message = field ? 'Check the ' + field.replaceAll('_', ' ') + ' field.' : body?.message
    return Promise.reject(new Error(message || 'Could not reach the server. Please try again.'))
  },
)

export function useData(path) {
  const [result, setResult] = useState({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    api
      .get(path, { signal })
      .then((data) => {
        if (!signal.aborted) setResult({ path, data, attempt })
      })
      .catch((error) => {
        if (!signal.aborted) setResult({ path, error: error.message })
      })
    return () => controller.abort()
  }, [path, attempt])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])
  return { ...(result.path === path ? result : {}), reload }
}

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api, setToken } from './api.js'
import { navigate, parseHash } from './utils.js'

const AppContext = createContext(null)

export function useApp() {
  return useContext(AppContext)
}

export function AppProvider({ children }) {
  const [me, setMe] = useState(null)
  const [demo, setDemo] = useState(false)
  const [inTelegram, setInTelegram] = useState(false)
  const [theme, setThemeState] = useState(() => localStorage.getItem('mi_theme') || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'))
  const [route, setRoute] = useState(parseHash)
  const [ready, setReady] = useState(false)
  const [authError, setAuthError] = useState('')
  const [toast, setToast] = useState('')
  const [unread, setUnread] = useState(0)
  const [feedVersion, setFeedVersion] = useState(0)
  const [hideNav, setHideNav] = useState(false)
  const [attempt, setAttempt] = useState(0)

  function showToast(message) {
    setToast(message)
    window.clearTimeout(showToast.timer)
    showToast.timer = window.setTimeout(() => setToast(''), 1800)
  }

  function setTheme(next) {
    setThemeState(next)
    if (!inTelegram) localStorage.setItem('mi_theme', next)
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff')
  }, [theme])

  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.parts.join('/'), route.query])

  useEffect(() => {
    let cancel = false
    async function login() {
      setReady(false)
      setAuthError('')
      let WebApp = null
      try {
        const mod = await import('@twa-dev/sdk')
        WebApp = mod.default || mod.WebApp
        WebApp?.ready?.()
        WebApp?.expand?.()
        WebApp?.disableVerticalSwipes?.()
      } catch { /* browser demo */ }
      if (WebApp?.initData) {
        setInTelegram(true)
        setThemeState(WebApp.colorScheme === 'light' ? 'light' : 'dark')
        WebApp.onEvent?.('themeChanged', () => {
          setThemeState(WebApp.colorScheme === 'light' ? 'light' : 'dark')
        })
        try {
          const data = await api('/auth', { method: 'POST', body: { initData: WebApp.initData } })
          if (cancel) return
          setToken(data.token)
          setMe(data.user)
          setDemo(false)
          setReady(true)
        } catch (error) {
          if (!cancel) {
            setAuthError(error.message)
            setReady(true)
          }
        }
        return
      }
      try {
        const username = localStorage.getItem('mi_demo_user') || 'shumo'
        const data = await api('/auth', { method: 'POST', body: { demoUsername: username } })
        if (cancel) return
        setToken(data.token)
        setMe(data.user)
        setDemo(Boolean(data.demo))
        setReady(true)
      } catch (error) {
        if (!cancel) {
          setAuthError(error.message)
          setReady(true)
        }
      }
    }
    login()
    return () => { cancel = true }
  }, [attempt])

  useEffect(() => {
    const onLost = () => {
      setMe(null)
      setAuthError('Сессия тамом шуд. Аз нав кушоед.')
    }
    window.addEventListener('mi-unauthorized', onLost)
    return () => window.removeEventListener('mi-unauthorized', onLost)
  }, [])

  useEffect(() => {
    if (!me) return undefined
    let stop = false
    const tick = () => api('/notifications/unread').then((data) => { if (!stop) setUnread(data.count) }).catch(() => {})
    tick()
    const id = window.setInterval(tick, 20000)
    return () => { stop = true; window.clearInterval(id) }
  }, [me, feedVersion])

  async function refreshMe() {
    const data = await api('/me')
    setMe(data.user)
    setUnread(data.unread)
    return data.user
  }

  async function loginAs(username) {
    localStorage.setItem('mi_demo_user', username)
    setToken('')
    const data = await api('/auth', { method: 'POST', body: { demoUsername: username } })
    setToken(data.token)
    setMe(data.user)
    setDemo(true)
    setFeedVersion((value) => value + 1)
    navigate('/profile')
    showToast(`Шумо ҳамчун @${data.user.username}`)
  }

  const value = useMemo(() => ({
    me,
    setMe,
    demo,
    inTelegram,
    theme,
    setTheme,
    route,
    ready,
    authError,
    retry: () => setAttempt((value) => value + 1),
    toast,
    showToast,
    unread,
    setUnread,
    feedVersion,
    bumpFeed: () => setFeedVersion((value) => value + 1),
    hideNav,
    setHideNav,
    refreshMe,
    loginAs,
  }), [me, demo, inTelegram, theme, route, ready, authError, toast, unread, feedVersion, hideNav])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

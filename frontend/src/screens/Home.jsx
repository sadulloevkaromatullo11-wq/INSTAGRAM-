import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { PostCard } from '../components/PostCard.jsx'
import { Stories } from '../components/Stories.jsx'
import { useApp } from '../context.jsx'

export function Home() {
  const { feedVersion } = useApp()
  const [posts, setPosts] = useState([])
  const [nextOffset, setNextOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const endRef = useRef(null)

  async function load(offset, replace) {
    if (lock.current) return
    lock.current = true
    try {
      const data = await api('/feed', { query: { offset, limit: 5 } })
      setPosts((current) => replace ? data.posts : [...current, ...data.posts])
      setNextOffset(data.nextOffset)
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      lock.current = false
    }
  }

  useEffect(() => {
    setLoading(true)
    setPosts([])
    lock.current = false
    load(0, true)
  }, [feedVersion])

  useEffect(() => {
    if (!endRef.current || nextOffset == null) return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) load(nextOffset, false)
    }, { rootMargin: '400px' })
    observer.observe(endRef.current)
    return () => observer.disconnect()
  }, [nextOffset, posts.length])

  function updatePost(id, next) {
    setPosts((current) => next ? current.map((post) => post.id === id ? { ...post, ...next } : post) : current.filter((post) => post.id !== id))
  }

  let seenRecommended = false

  return (
    <div>
      <header className="sticky top-0 z-20 flex h-12 items-center border-b border-[var(--line)] bg-[var(--bg)]/90 px-4 backdrop-blur">
        <h1 className="logo text-[26px] leading-none">Mini Instagram</h1>
      </header>
      <Stories version={feedVersion} />
      {loading && posts.length === 0 && <FeedSkeleton />}
      {error && <div className="px-4 py-6 text-center text-sm text-[var(--muted)]">{error}</div>}
      {!loading && posts.length === 0 && !error && (
        <div className="px-8 py-16 text-center text-sm text-[var(--muted)]">Лента холӣ аст. Ба касе обуна шавед ё аввалин постотонро гузоред.</div>
      )}
      {posts.map((post) => {
        const showDivider = post.recommended && !seenRecommended
        if (post.recommended) seenRecommended = true
        return (
          <div key={post.id}>
            {showDivider && <div className="px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Тавсияҳо барои шумо</div>}
            <PostCard post={post} onChange={(next) => updatePost(post.id, next)} />
          </div>
        )
      })}
      {nextOffset != null && <div ref={endRef} className="h-8" />}
      {nextOffset == null && posts.length > 0 && <div className="py-6 text-center text-xs text-[var(--muted)]">Ҳамааш ҳамин буд</div>}
    </div>
  )
}

function FeedSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-[420px] bg-[var(--line)]" />
      <div className="space-y-2 px-3 py-3">
        <div className="h-3 w-24 rounded bg-[var(--line)]" />
        <div className="h-3 w-48 rounded bg-[var(--line)]" />
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Avatar } from '../components/Avatar.jsx'
import { IconPlay, IconSearch } from '../icons.jsx'
import { useApp } from '../context.jsx'
import { displayName, navigate } from '../utils.js'

export function Explore() {
  const { showToast } = useApp()
  const [query, setQuery] = useState('')
  const [tags, setTags] = useState([])
  const [result, setResult] = useState({ users: [], tags: [] })
  const [posts, setPosts] = useState([])
  const [nextOffset, setNextOffset] = useState(null)

  useEffect(() => {
    api('/tags').then((data) => setTags(data.tags)).catch((error) => showToast(error.message))
    api('/explore', { query: { offset: 0, limit: 18 } }).then((data) => {
      setPosts(data.posts)
      setNextOffset(data.nextOffset)
    }).catch((error) => showToast(error.message))
  }, [])

  useEffect(() => {
    if (!query.trim()) {
      setResult({ users: [], tags: [] })
      return undefined
    }
    const timer = window.setTimeout(() => {
      api('/search', { query: { q: query.trim() } })
        .then(setResult)
        .catch((error) => showToast(error.message))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query])

  async function more() {
    if (nextOffset == null) return
    const data = await api('/explore', { query: { offset: nextOffset, limit: 18 } })
    setPosts((current) => [...current, ...data.posts])
    setNextOffset(data.nextOffset)
  }

  const searching = query.trim().length > 0

  return (
    <div>
      <div className="sticky top-0 z-20 bg-[var(--bg)] px-3 py-3">
        <label className="flex items-center gap-2 rounded-xl bg-[var(--line)]/60 px-3 py-2">
          <span className="text-[var(--muted)]"><IconSearch /></span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ҷустуҷӯи корбар ё хештег" className="w-full" />
        </label>
      </div>
      {searching ? (
        <div className="px-3 pb-6">
          {result.users.map((user) => (
            <button key={user.id} onClick={() => navigate(`/u/${user.username}`)} className="flex w-full items-center gap-3 py-2 text-left">
              <Avatar src={user.avatarUrl} name={user.username} size={46} />
              <span>
                <span className="block text-sm font-semibold">{user.username}</span>
                <span className="block text-xs text-[var(--muted)]">{displayName(user)}</span>
              </span>
            </button>
          ))}
          {result.tags.map((tag) => (
            <button key={tag.tag} onClick={() => navigate(`/t/${tag.tag}`)} className="flex w-full items-center justify-between py-3 text-left">
              <span className="text-sm font-semibold">#{tag.tag}</span>
              <span className="text-xs text-[var(--muted)]">{tag.count} пост</span>
            </button>
          ))}
          {result.users.length === 0 && result.tags.length === 0 && (
            <div className="py-10 text-center text-sm text-[var(--muted)]">Чизе ёфт нашуд</div>
          )}
        </div>
      ) : (
        <>
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-3">
            {tags.map((tag) => (
              <button key={tag.tag} onClick={() => navigate(`/t/${tag.tag}`)} className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1.5 text-sm">
                #{tag.tag}
              </button>
            ))}
          </div>
          <PostGrid posts={posts} />
          {nextOffset != null && (
            <button onClick={more} className="mx-auto my-4 block text-sm font-semibold text-[var(--accent)]">Бештар</button>
          )}
        </>
      )}
    </div>
  )
}

export function TagScreen({ tag }) {
  const [posts, setPosts] = useState([])
  const [nextOffset, setNextOffset] = useState(0)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    api('/tags/' + encodeURIComponent(tag), { query: { offset: 0 } })
      .then((data) => {
        setPosts(data.posts)
        setNextOffset(data.nextOffset)
      })
      .catch(() => setMissing(true))
  }, [tag])

  return (
    <div>
      <ScreenHeader title={`#${tag}`} />
      {missing && <div className="px-4 py-10 text-center text-sm text-[var(--muted)]">Хештег ёфт нашуд</div>}
      <PostGrid posts={posts} />
      {nextOffset != null && posts.length > 0 && (
        <button onClick={async () => {
          const data = await api('/tags/' + encodeURIComponent(tag), { query: { offset: nextOffset } })
          setPosts((current) => [...current, ...data.posts])
          setNextOffset(data.nextOffset)
        }} className="mx-auto my-4 block text-sm font-semibold text-[var(--accent)]">Бештар</button>
      )}
    </div>
  )
}

export function PostGrid({ posts }) {
  if (!posts.length) return null
  return (
    <div className="grid grid-cols-3 gap-0.5">
      {posts.map((post) => (
        <button key={post.id} onClick={() => navigate(`/p/${post.id}`)} className="relative aspect-square bg-neutral-900">
          {post.mediaType === 'video'
            ? <video src={post.mediaUrl} className="h-full w-full object-cover" muted />
            : <img src={post.mediaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
          {post.mediaType === 'video' && <span className="absolute right-1 top-1"><IconPlay /></span>}
        </button>
      ))}
    </div>
  )
}

export function ScreenHeader({ title }) {
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-[var(--line)] bg-[var(--bg)]/90 px-2 backdrop-blur">
      <button aria-label="Бозгашт" onClick={() => (window.history.length > 1 ? window.history.back() : navigate('/'))} className="grid h-10 w-10 place-items-center">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M15 5 8 12l7 7" /></svg>
      </button>
      <h1 className="truncate text-base font-semibold">{title}</h1>
    </header>
  )
}

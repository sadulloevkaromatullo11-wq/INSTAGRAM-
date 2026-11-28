import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { Avatar } from '../components/Avatar.jsx'
import { FollowButton } from '../components/FollowButton.jsx'
import { Sheet } from '../components/Sheet.jsx'
import { PostGrid, ScreenHeader } from './Explore.jsx'
import { useApp } from '../context.jsx'
import { displayName, navigate } from '../utils.js'

export function Profile({ username }) {
  const { me, demo, inTelegram, theme, setTheme, refreshMe, loginAs, showToast } = useApp()
  const [user, setUser] = useState(null)
  const [posts, setPosts] = useState([])
  const [nextOffset, setNextOffset] = useState(null)
  const [missing, setMissing] = useState(false)
  const [bio, setBio] = useState('')
  const [editing, setEditing] = useState(false)
  const [sheet, setSheet] = useState(null)
  const [people, setPeople] = useState([])
  const [accounts, setAccounts] = useState([])
  const fileRef = useRef(null)
  const lookup = username || me?.username
  const own = user && me && user.id === me.id

  useEffect(() => {
    if (!lookup) return undefined
    let stop = false
    setMissing(false)
    api(`/users/${encodeURIComponent(lookup)}`)
      .then((data) => {
        if (stop) return
        setUser(data.user)
        setBio(data.user.bio || '')
      })
      .catch(() => { if (!stop) setMissing(true) })
    api(`/users/${encodeURIComponent(lookup)}/posts`, { query: { offset: 0 } })
      .then((data) => {
        if (stop) return
        setPosts(data.posts)
        setNextOffset(data.nextOffset)
      })
      .catch(() => {})
    return () => { stop = true }
  }, [lookup])

  useEffect(() => {
    if (!demo || username) return undefined
    api('/demo/accounts').then((data) => setAccounts(data.accounts)).catch(() => {})
  }, [demo, username])

  async function saveBio() {
    try {
      const data = await api('/me', { method: 'PATCH', body: { bio } })
      setUser(data.user)
      refreshMe()
      setEditing(false)
      showToast('Захира шуд')
    } catch (error) {
      showToast(error.message)
    }
  }

  async function onAvatar(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    try {
      const data = await api('/me/avatar', { method: 'POST', form })
      setUser(data.user)
      refreshMe()
    } catch (error) {
      showToast(error.message)
    }
  }

  async function openPeople(kind) {
    setSheet(kind)
    const data = await api(`/users/${user.username}/${kind}`)
    setPeople(data.users)
  }

  if (missing) {
    return (
      <div>
        {username && <ScreenHeader title="Профил" />}
        <div className="px-6 py-16 text-center text-sm text-[var(--muted)]">Корбар ёфт нашуд</div>
      </div>
    )
  }

  if (!user) return <div className="px-4 py-8 text-sm text-[var(--muted)]">Бор мешавад...</div>

  return (
    <div>
      {username && <ScreenHeader title={user.username} />}
      {!username && (
        <header className="flex h-12 items-center px-4">
          <h1 className="text-lg font-semibold">{user.username}</h1>
        </header>
      )}
      <div className="flex items-center gap-6 px-4 py-3">
        <button onClick={() => own && fileRef.current?.click()} className="relative">
          <Avatar src={user.avatarUrl} name={user.username} size={86} />
        </button>
        <div className="grid flex-1 grid-cols-3 text-center">
          <Stat value={user.postCount} label="нашр" />
          <Stat value={user.followers} label="обуначиён" onClick={() => openPeople('followers')} />
          <Stat value={user.following} label="обунаҳо" onClick={() => openPeople('following')} />
        </div>
      </div>
      <div className="px-4">
        <div className="text-sm font-semibold">{displayName(user)}</div>
        {editing ? (
          <div className="mt-2">
            <textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={150} rows={3} className="w-full resize-none rounded-xl border border-[var(--line)] px-3 py-2" />
            <div className="mt-2 flex gap-2">
              <button onClick={() => { setEditing(false); setBio(user.bio || '') }} className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm">Бекор</button>
              <button onClick={saveBio} className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white">Захира</button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-wrap text-sm">{user.bio}</p>
        )}
        <div className="mt-3">
          {own ? (
            <button onClick={() => setEditing(true)} className="w-full rounded-lg border border-[var(--line)] py-1.5 text-sm font-semibold">Таҳрири bio</button>
          ) : (
            <FollowButton user={user} onChange={(next) => { setUser(next); refreshMe() }} />
          )}
        </div>
      </div>
      <div className="mt-4 border-t border-[var(--line)]">
        <PostGrid posts={posts} />
        {posts.length === 0 && <div className="py-12 text-center text-sm text-[var(--muted)]">Ҳанӯз пост нест</div>}
        {nextOffset != null && (
          <button onClick={async () => {
            const data = await api(`/users/${user.username}/posts`, { query: { offset: nextOffset } })
            setPosts((current) => [...current, ...data.posts])
            setNextOffset(data.nextOffset)
          }} className="mx-auto my-4 block text-sm font-semibold text-[var(--accent)]">Бештар</button>
        )}
      </div>
      {own && (
        <div className="space-y-4 px-4 py-5">
          {!inTelegram && (
            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="text-sm font-semibold text-[var(--accent)]">
              {theme === 'dark' ? 'Мавзӯи равшан' : 'Мавзӯи торик'}
            </button>
          )}
          {demo && accounts.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Ҳисоби намоишӣ</div>
              <div className="no-scrollbar flex gap-3 overflow-x-auto">
                {accounts.map((account) => (
                  <button key={account.id} onClick={() => loginAs(account.username)} className="w-16 shrink-0 text-center">
                    <Avatar src={account.avatarUrl} name={account.username} size={52} className={account.username === me.username ? 'ring-2 ring-[var(--accent)]' : ''} />
                    <span className="mt-1 block truncate text-[11px]">{account.username}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-[var(--muted)]">Mini Instagram · Telegram Mini App</p>
        </div>
      )}
      <input ref={fileRef} hidden type="file" accept="image/*" onChange={onAvatar} />
      {sheet && (
        <Sheet title={sheet === 'followers' ? 'Обуначиён' : 'Обунаҳо'} onClose={() => setSheet(null)}>
          {people.length === 0 && <div className="px-4 py-8 text-center text-sm text-[var(--muted)]">Рӯйхат холӣ аст</div>}
          {people.map((person) => (
            <div key={person.id} className="flex items-center gap-3 px-2 py-2">
              <button onClick={() => { setSheet(null); navigate(`/u/${person.username}`) }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <Avatar src={person.avatarUrl} name={person.username} size={42} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{person.username}</span>
                  <span className="block truncate text-xs text-[var(--muted)]">{displayName(person)}</span>
                </span>
              </button>
              <FollowButton user={person} full={false} onChange={refreshMe} />
            </div>
          ))}
        </Sheet>
      )}
    </div>
  )
}

function Stat({ value, label, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className="text-center">
      <div className="text-base font-semibold">{value}</div>
      <div className="text-[11px] text-[var(--muted)]">{label}</div>
    </Tag>
  )
}

import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Avatar } from '../components/Avatar.jsx'
import { useApp } from '../context.jsx'
import { navigate, timeAgo } from '../utils.js'

export function Notifications() {
  const { setUnread } = useApp()
  const [items, setItems] = useState(null)

  useEffect(() => {
    let stop = false
    api('/notifications').then((data) => { if (!stop) setItems(data.notifications) }).catch(() => { if (!stop) setItems([]) })
    const timer = window.setTimeout(() => {
      api('/notifications/read', { method: 'POST' }).then(() => setUnread(0)).catch(() => {})
    }, 700)
    return () => { stop = true; window.clearTimeout(timer) }
  }, [setUnread])

  return (
    <div>
      <header className="sticky top-0 z-20 flex h-12 items-center border-b border-[var(--line)] bg-[var(--bg)]/90 px-4 backdrop-blur">
        <h1 className="text-lg font-semibold">Огоҳиҳо</h1>
      </header>
      {items === null && <div className="px-4 py-8 text-sm text-[var(--muted)]">Бор мешавад...</div>}
      {items?.length === 0 && <div className="px-8 py-16 text-center text-sm text-[var(--muted)]">Огоҳиҳо нестанд</div>}
      {items?.map((item) => (
        <button
          key={item.id}
          onClick={() => navigate(item.postId && item.postThumb ? `/p/${item.postId}` : `/u/${item.actor.username}`)}
          className={`flex w-full items-center gap-3 px-4 py-3 text-left ${item.read ? '' : 'bg-[var(--accent)]/10'}`}
        >
          <Avatar src={item.actor.avatarUrl} name={item.actor.username} size={44} />
          <span className="min-w-0 flex-1">
            <span className="text-sm"><b>{item.actor.username}</b> {item.text}</span>
            <span className="mt-0.5 block text-[11px] text-[var(--muted)]">{timeAgo(item.createdAt)}</span>
          </span>
          {item.postThumb && <img src={item.postThumb} alt="" className="h-11 w-11 object-cover" />}
        </button>
      ))}
    </div>
  )
}

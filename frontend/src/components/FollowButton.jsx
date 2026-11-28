import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { useApp } from '../context.jsx'

export function FollowButton({ user, onChange, full = true }) {
  const { showToast } = useApp()
  const [on, setOn] = useState(user.followedByMe)
  const [busy, setBusy] = useState(false)

  useEffect(() => setOn(user.followedByMe), [user.followedByMe, user.id])

  if (user.isMe) return null

  async function toggle() {
    setBusy(true)
    const next = !on
    setOn(next)
    try {
      const data = await api(`/users/${user.username}/follow`, { method: next ? 'POST' : 'DELETE' })
      setOn(data.user.followedByMe)
      onChange?.(data.user)
    } catch (error) {
      setOn(!next)
      showToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      disabled={busy}
      onClick={toggle}
      className={`rounded-lg px-4 py-1.5 text-sm font-semibold disabled:opacity-60 ${full ? 'w-full' : ''} ${on ? 'border border-[var(--line)]' : 'bg-[var(--accent)] text-white'}`}
    >
      {on ? 'Обуна шудед' : 'Обуна шудан'}
    </button>
  )
}

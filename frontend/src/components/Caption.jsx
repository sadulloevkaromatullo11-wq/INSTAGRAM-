import { navigate } from '../utils.js'

export function Caption({ text, username, clamp = false }) {
  if (!text && !username) return null
  const parts = String(text || '').split(/([ \n]+|#[\p{L}\p{N}_]+|@[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)/u)
  return (
    <p className={`text-sm leading-snug whitespace-pre-wrap ${clamp ? 'line-clamp-2' : ''}`}>
      {username && (
        <button className="mr-1.5 font-semibold" onClick={() => navigate(`/u/${username}`)}>{username}</button>
      )}
      {parts.map((part, index) => {
        if (part.startsWith('#')) {
          const tag = part.slice(1)
          return <button key={index} className="text-[var(--accent)]" onClick={() => navigate(`/t/${tag}`)}>#{tag}</button>
        }
        if (part.startsWith('@')) {
          const name = part.slice(1).replace(/[^\w.]/g, '')
          return <button key={index} className="text-[var(--accent)]" onClick={() => navigate(`/u/${name}`)}>@{name}</button>
        }
        return <span key={index}>{part}</span>
      })}
    </p>
  )
}

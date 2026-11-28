import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Avatar } from '../components/Avatar.jsx'
import { PostCard } from '../components/PostCard.jsx'
import { ScreenHeader } from './Explore.jsx'
import { useApp } from '../context.jsx'
import { navigate, timeAgo } from '../utils.js'

export function PostPage({ id }) {
  const { me, showToast } = useApp()
  const [post, setPost] = useState(null)
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [missing, setMissing] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let stop = false
    setMissing(false)
    setPost(null)
    api(`/posts/${id}`)
      .then((data) => { if (!stop) setPost(data.post) })
      .catch(() => { if (!stop) setMissing(true) })
    api(`/posts/${id}/comments`)
      .then((data) => { if (!stop) setComments(data.comments) })
      .catch(() => {})
    return () => { stop = true }
  }, [id])

  async function send() {
    const value = text.trim()
    if (!value || sending) return
    setSending(true)
    try {
      const data = await api(`/posts/${id}/comments`, { method: 'POST', body: { text: value } })
      setComments((current) => [...current, data.comment])
      setPost((current) => current ? { ...current, commentCount: data.commentCount } : current)
      setText('')
    } catch (error) {
      showToast(error.message)
    } finally {
      setSending(false)
    }
  }

  async function remove(comment) {
    try {
      const data = await api(`/comments/${comment.id}`, { method: 'DELETE' })
      setComments((current) => current.filter((item) => item.id !== comment.id))
      setPost((current) => current ? { ...current, commentCount: data.commentCount } : current)
    } catch (error) {
      showToast(error.message)
    }
  }

  if (missing) {
    return (
      <div>
        <ScreenHeader title="Пост" />
        <div className="px-6 py-16 text-center text-sm text-[var(--muted)]">Пост ёфт нашуд</div>
      </div>
    )
  }
  if (!post) return <div className="px-4 py-8 text-sm text-[var(--muted)]">Бор мешавад...</div>

  return (
    <div>
      <ScreenHeader title="Пост" />
      <PostCard post={post} detailed onChange={(next) => { if (!next) navigate('/'); else setPost((current) => ({ ...current, ...next })) }} />
      <div className="px-3 pb-24">
        {comments.map((comment) => {
          const canDelete = comment.author.id === me?.id || post.author.id === me?.id
          return (
            <div key={comment.id} className="flex gap-3 py-2.5">
              <button onClick={() => navigate(`/u/${comment.author.username}`)}>
                <Avatar src={comment.author.avatarUrl} name={comment.author.username} size={32} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <button className="mr-1.5 font-semibold" onClick={() => navigate(`/u/${comment.author.username}`)}>{comment.author.username}</button>
                  {comment.text}
                </p>
                <div className="mt-1 flex gap-3 text-[11px] text-[var(--muted)]">
                  <span>{timeAgo(comment.createdAt)}</span>
                  {canDelete && <button onClick={() => remove(comment)}>Нест кардан</button>}
                </div>
              </div>
            </div>
          )
        })}
        {comments.length === 0 && <div className="py-6 text-center text-sm text-[var(--muted)]">Аввалин шарҳро нависед</div>}
      </div>
      <form
        onSubmit={(event) => { event.preventDefault(); send() }}
        className="fixed bottom-14 left-1/2 z-20 flex w-full max-w-[480px] -translate-x-1/2 items-center gap-2 border-t border-[var(--line)] bg-[var(--bg)] px-3 py-2"
      >
        <Avatar src={me?.avatarUrl} name={me?.username} size={32} />
        <input value={text} onChange={(event) => setText(event.target.value)} maxLength={500} placeholder="Шарҳ нависед..." className="flex-1" />
        <button type="submit" disabled={!text.trim() || sending} className="text-sm font-semibold text-[var(--accent)] disabled:opacity-40">Фиристодан</button>
      </form>
    </div>
  )
}

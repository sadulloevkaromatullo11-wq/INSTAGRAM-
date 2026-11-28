import { useRef, useState } from 'react'
import { api } from '../api.js'
import { useApp } from '../context.jsx'
import { IconComment, IconHeart, IconMore, IconSend } from '../icons.jsx'
import { navigate, sharePost, timeAgo } from '../utils.js'
import { Avatar } from './Avatar.jsx'
import { Caption } from './Caption.jsx'
import { Sheet, SheetButton } from './Sheet.jsx'

export function PostCard({ post, onChange, detailed = false }) {
  const { me, showToast, bumpFeed } = useApp()
  const [menu, setMenu] = useState(false)
  const [heart, setHeart] = useState(false)
  const lastTap = useRef(0)
  const mine = post.author?.id === me?.id

  async function toggleLike(force) {
    const shouldLike = force === true ? true : !post.likedByMe
    if (force === true && post.likedByMe) {
      setHeart(true)
      window.setTimeout(() => setHeart(false), 700)
      return
    }
    const previous = post
    onChange?.({ ...post, likedByMe: shouldLike, likeCount: post.likeCount + (shouldLike ? 1 : -1) })
    if (shouldLike) {
      setHeart(true)
      window.setTimeout(() => setHeart(false), 700)
    }
    try {
      const data = await api(`/posts/${post.id}/like`, { method: shouldLike ? 'POST' : 'DELETE' })
      onChange?.({ ...post, ...data })
    } catch (error) {
      onChange?.(previous)
      showToast(error.message)
    }
  }

  function onMediaClick() {
    const now = Date.now()
    if (now - lastTap.current < 280) toggleLike(true)
    lastTap.current = now
  }

  async function remove() {
    setMenu(false)
    if (!window.confirm('Пост нест карда шавад?')) return
    try {
      await api(`/posts/${post.id}`, { method: 'DELETE' })
      bumpFeed()
      showToast('Пост нест шуд')
      if (detailed) navigate('/')
      else onChange?.(null)
    } catch (error) {
      showToast(error.message)
    }
  }

  async function share() {
    const result = await sharePost(post)
    if (result === 'copy') showToast('Пайванд нусха шуд')
  }

  return (
    <article className="border-b border-[var(--line)] pb-3">
      <header className="flex items-center gap-3 px-3 py-2.5">
        <button onClick={() => navigate(`/u/${post.author.username}`)} className="shrink-0">
          <Avatar src={post.author.avatarUrl} name={post.author.username} size={34} />
        </button>
        <button onClick={() => navigate(`/u/${post.author.username}`)} className="min-w-0 flex-1 text-left">
          <div className="truncate text-sm font-semibold">{post.author.username}</div>
          {post.location && <div className="truncate text-[11px] text-[var(--muted)]">{post.location}</div>}
        </button>
        <button aria-label="Бештар" onClick={() => setMenu(true)} className="p-1 text-[var(--text)]"><IconMore /></button>
      </header>
      <div className="relative bg-black">
        {post.mediaType === 'video' ? (
          <video src={post.mediaUrl} className={`${detailed ? 'max-h-[52vh]' : 'max-h-[calc(100dvh-18rem)]'} w-full bg-black`} controls playsInline preload="metadata" />
        ) : (
          <img src={post.mediaUrl} alt="" className={`${detailed ? 'max-h-[52vh]' : 'max-h-[calc(100dvh-18rem)]'} w-full object-cover`} onClick={onMediaClick} />
        )}
        {heart && (
          <span className="heart-pop pointer-events-none absolute left-1/2 top-1/2 text-[var(--danger)]">
            <IconHeart filled size={92} />
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 px-3 pt-2.5">
        <button aria-label="Лайк" onClick={() => toggleLike()} className={post.likedByMe ? 'text-[var(--danger)]' : ''}>
          <IconHeart filled={post.likedByMe} />
        </button>
        <button aria-label="Шарҳ" onClick={() => navigate(`/p/${post.id}`)}><IconComment /></button>
        <button aria-label="Бахшидан" onClick={share}><IconSend /></button>
      </div>
      <div className="px-3 pt-1.5">
        <div className="text-sm font-semibold">{post.likeCount.toLocaleString('ru-RU')} лайк</div>
        {post.caption && <div className="mt-1"><Caption username={post.author.username} text={post.caption} clamp={!detailed} /></div>}
        {!detailed && post.commentCount > 0 && (
          <button onClick={() => navigate(`/p/${post.id}`)} className="mt-1 text-sm text-[var(--muted)]">
            Ҳамаи {post.commentCount} шарҳ
          </button>
        )}
        <div className="mt-1 text-[11px] text-[var(--muted)]">{timeAgo(post.createdAt)}</div>
      </div>
      {menu && (
        <Sheet onClose={() => setMenu(false)}>
          <SheetButton onClick={() => { setMenu(false); share() }}>Бахшидан ба Telegram</SheetButton>
          <SheetButton onClick={async () => { setMenu(false); await navigator.clipboard.writeText(`${location.origin}${location.pathname}#/p/${post.id}`); showToast('Пайванд нусха шуд') }}>Нусхаи пайванд</SheetButton>
          {mine && <SheetButton danger onClick={remove}>Нест кардан</SheetButton>}
          <SheetButton onClick={() => setMenu(false)}>Бекор</SheetButton>
        </Sheet>
      )}
    </article>
  )
}

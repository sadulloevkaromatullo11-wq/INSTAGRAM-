import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { useApp } from '../context.jsx'
import { IconClose } from '../icons.jsx'
import { navigate } from '../utils.js'
import { Avatar } from './Avatar.jsx'
import { Sheet } from './Sheet.jsx'

function Ring({ active, children }) {
  return (
    <div className={`rounded-full p-[2px] ${active ? 'story-ring' : 'bg-[var(--line)]'}`}>
      <div className="rounded-full bg-[var(--bg)] p-[2px]">{children}</div>
    </div>
  )
}

export function Stories({ version }) {
  const { me, setHideNav } = useApp()
  const [groups, setGroups] = useState([])
  const [viewer, setViewer] = useState(null)

  useEffect(() => {
    let stop = false
    api('/stories').then((data) => { if (!stop) setGroups(data.groups) }).catch(() => {})
    return () => { stop = true }
  }, [version])

  const mine = groups.find((group) => group.mine) || { user: me, stories: [], allSeen: true, mine: true }
  const others = groups.filter((group) => !group.mine)
  const reel = [...(mine.stories?.length ? [mine] : []), ...others]

  return (
    <>
      <div className="no-scrollbar flex gap-3 overflow-x-auto px-3 py-3">
        <StoryBubble
          name="Шумо"
          avatar={me?.avatarUrl}
          username={me?.username}
          active={mine.stories.length > 0}
          plus
          onClick={() => (mine.stories.length ? setViewer({ userIndex: 0, storyIndex: 0 }) : navigate('/create?mode=story'))}
          onPlus={() => navigate('/create?mode=story')}
        />
        {others.map((group) => (
          <StoryBubble
            key={group.user.id}
            name={group.user.username}
            avatar={group.user.avatarUrl}
            username={group.user.username}
            active={!group.allSeen}
            onClick={() => setViewer({ userIndex: reel.findIndex((item) => item.user.id === group.user.id), storyIndex: 0 })}
          />
        ))}
      </div>
      {viewer && (
        <StoryViewer
          reel={reel}
          start={viewer}
          onClose={() => setViewer(null)}
          onHideNav={setHideNav}
          mineId={me?.id}
        />
      )}
    </>
  )
}

function StoryBubble({ name, avatar, username, active, plus = false, onClick, onPlus }) {
  return (
    <button onClick={onClick} className="w-[72px] shrink-0 text-center">
      <div className="relative mx-auto w-fit">
        <Ring active={active}>
          <Avatar src={avatar} name={username || name} size={58} />
        </Ring>
        {plus && (
          <span
            onClick={(event) => { event.stopPropagation(); onPlus?.() }}
            className="absolute -bottom-0.5 -right-0.5 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-[var(--bg)] bg-[var(--accent)] text-[12px] font-bold leading-none text-white"
          >
            +
          </span>
        )}
      </div>
      <div className="mt-1 truncate text-[11px]">{name}</div>
    </button>
  )
}

function StoryViewer({ reel, start, onClose, onHideNav, mineId }) {
  const [userIndex, setUserIndex] = useState(start.userIndex < 0 ? 0 : start.userIndex)
  const [storyIndex, setStoryIndex] = useState(start.storyIndex || 0)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const [viewers, setViewers] = useState(null)

  const group = reel[userIndex]
  const story = group?.stories[storyIndex]

  useEffect(() => {
    onHideNav(true)
    return () => onHideNav(false)
  }, [onHideNav])

  useEffect(() => {
    if (!story) return undefined
    api(`/stories/${story.id}/view`, { method: 'POST' }).catch(() => {})
  }, [story?.id])

  function close() { onClose() }

  function next() {
    if (!group) return close()
    if (storyIndex < group.stories.length - 1) {
      setStoryIndex((value) => value + 1)
      setProgress(0)
      return
    }
    if (userIndex < reel.length - 1) {
      setUserIndex((value) => value + 1)
      setStoryIndex(0)
      setProgress(0)
      return
    }
    close()
  }

  function prev() {
    if (storyIndex > 0) {
      setStoryIndex((value) => value - 1)
      setProgress(0)
      return
    }
    if (userIndex > 0) {
      const previous = reel[userIndex - 1]
      setUserIndex((value) => value - 1)
      setStoryIndex(Math.max(0, previous.stories.length - 1))
      setProgress(0)
    }
  }

  useEffect(() => {
    if (!story || paused || viewers || story.mediaType === 'video') return undefined
    const started = Date.now()
    let frame
    const tick = () => {
      const value = Math.min(1, (Date.now() - started) / 5000)
      setProgress(value)
      if (value >= 1) next()
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [story?.id, paused, viewers])

  const actions = useRef({})
  actions.current = { next, prev, close }
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') actions.current.close()
      if (event.key === 'ArrowRight') actions.current.next()
      if (event.key === 'ArrowLeft') actions.current.prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!story) return null
  const mine = group.user.id === mineId

  async function openViewers() {
    setPaused(true)
    try {
      const data = await api(`/stories/${story.id}/viewers`)
      setViewers(data.users)
    } catch {
      setPaused(false)
    }
  }

  let holdTimer
  function pointerDown() {
    holdTimer = window.setTimeout(() => setPaused(true), 180)
  }
  function pointerUp(action) {
    window.clearTimeout(holdTimer)
    const wasPaused = paused
    setPaused(false)
    if (!wasPaused) action()
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black">
      <div className="relative h-dvh w-full max-w-[480px]">
        {story.mediaType === 'video' ? (
          <video
            src={story.mediaUrl}
            className="absolute inset-0 h-full w-full object-contain"
            autoPlay
            playsInline
            onEnded={next}
            onPause={() => setPaused(true)}
            onPlay={() => setPaused(false)}
          />
        ) : (
          <img src={story.mediaUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/70 to-transparent px-2 pt-[max(10px,env(safe-area-inset-top))]">
          <div className="flex gap-1">
            {group.stories.map((item, index) => (
              <div key={item.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/35">
                <div
                  className="h-full bg-white"
                  style={{ width: index < storyIndex ? '100%' : index === storyIndex ? `${progress * 100}%` : '0%' }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2 px-1 text-white">
            <Avatar src={group.user.avatarUrl} name={group.user.username} size={32} />
            <button className="flex-1 text-left text-sm font-semibold" onClick={() => { close(); navigate(`/u/${group.user.username}`) }}>
              {group.user.username}
            </button>
            <button aria-label="Пӯшидан" onClick={close}><IconClose /></button>
          </div>
        </div>
        <button className="absolute bottom-24 left-0 top-24 z-10 w-1/3" onPointerDown={pointerDown} onPointerUp={() => pointerUp(prev)} onPointerLeave={() => { window.clearTimeout(holdTimer); setPaused(false) }} />
        <button className="absolute bottom-24 right-0 top-24 z-10 w-1/3" onPointerDown={pointerDown} onPointerUp={() => pointerUp(next)} onPointerLeave={() => { window.clearTimeout(holdTimer); setPaused(false) }} />
        {mine && (
          <button onClick={openViewers} className="absolute bottom-6 left-0 right-0 z-10 text-center text-sm font-medium text-white">
            Диданд{story.viewersCount ? `: ${story.viewersCount}` : ''}
          </button>
        )}
        {viewers && (
          <Sheet title="Диданд" onClose={() => { setViewers(null); setPaused(false) }}>
            {viewers.length === 0 && <div className="px-4 py-8 text-center text-sm text-[var(--muted)]">Ҳанӯз касе надидааст</div>}
            {viewers.map((user) => (
              <button key={user.id} onClick={() => { setViewers(null); close(); navigate(`/u/${user.username}`) }} className="flex w-full items-center gap-3 px-3 py-2 text-left">
                <Avatar src={user.avatarUrl} name={user.username} size={40} />
                <div>
                  <div className="text-sm font-semibold">{user.username}</div>
                  <div className="text-xs text-[var(--muted)]">{[user.firstName, user.lastName].filter(Boolean).join(' ')}</div>
                </div>
              </button>
            ))}
          </Sheet>
        )}
      </div>
    </div>
  )
}

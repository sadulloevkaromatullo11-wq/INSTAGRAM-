import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api.js'
import { useApp } from '../context.jsx'
import { ASPECTS, FILTERS, PLACES, navigate, renderImage } from '../utils.js'

export function Create() {
  const { route, showToast, bumpFeed } = useApp()
  const initialKind = new URLSearchParams(route.query).get('mode') === 'story' ? 'story' : 'post'
  const [kind, setKind] = useState(initialKind)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [step, setStep] = useState('pick')
  const [filter, setFilter] = useState('normal')
  const [aspect, setAspect] = useState('portrait')
  const [caption, setCaption] = useState('')
  const [location, setLocation] = useState('')
  const [busy, setBusy] = useState(false)
  const inputRef = useRef(null)
  const css = FILTERS.find((item) => item.id === filter)?.css || 'none'
  const tags = useMemo(() => [...caption.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((match) => match[1].toLowerCase()), [caption])

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function reset() {
    if (preview) URL.revokeObjectURL(preview)
    setFile(null)
    setPreview('')
    setStep('pick')
    setCaption('')
    setLocation('')
    setFilter('normal')
  }

  async function onFile(event) {
    const next = event.target.files?.[0]
    event.target.value = ''
    if (!next) return
    if (next.size > 40 * 1024 * 1024) {
      showToast('Файл калонтар аз 40 МБ аст')
      return
    }
    const video = next.type.startsWith('video/')
    if (video) {
      const url = URL.createObjectURL(next)
      const duration = await videoDuration(url)
      URL.revokeObjectURL(url)
      const max = kind === 'story' ? 20 : 60
      if (duration && duration > max) {
        showToast(kind === 'story' ? 'Сториз то 20 сония' : 'Видео то 60 сония')
        return
      }
    }
    if (preview) URL.revokeObjectURL(preview)
    setFile(next)
    setPreview(URL.createObjectURL(next))
    setStep(video ? 'details' : 'edit')
  }

  async function publish() {
    if (!file || busy) return
    setBusy(true)
    try {
      const prepared = file.type.startsWith('image/')
        ? await renderImage(file, { filter: css, aspect: kind === 'story' ? 'portrait' : aspect })
        : file
      const form = new FormData()
      form.append('file', prepared)
      if (kind === 'post') {
        form.append('caption', caption)
        form.append('location', location)
        form.append('hashtags', tags.join(','))
        await api('/posts', { method: 'POST', form })
      } else {
        await api('/stories', { method: 'POST', form })
      }
      bumpFeed()
      showToast(kind === 'story' ? 'Сториз барои 24 соат нашр шуд' : 'Пост нашр шуд')
      reset()
      navigate('/')
    } catch (error) {
      showToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  function locate() {
    if (!navigator.geolocation) {
      showToast('Макон дастрас нест')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => setLocation(`${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`),
      () => showToast('Иҷозати макон дода нашуд'),
      { enableHighAccuracy: false, timeout: 8000 },
    )
  }

  return (
    <div className="px-4 py-4">
      <div className="grid grid-cols-2 rounded-xl bg-[var(--line)]/50 p-1 text-sm font-semibold">
        {[['post', 'Пост'], ['story', 'Сториз']].map(([id, label]) => (
          <button key={id} onClick={() => { setKind(id); if (step !== 'pick') reset() }} className={`rounded-lg py-2 ${kind === id ? 'bg-[var(--text)] text-[var(--bg)]' : 'text-[var(--muted)]'}`}>
            {label}
          </button>
        ))}
      </div>

      {step === 'pick' && (
        <div className="mt-8">
          <button onClick={() => inputRef.current?.click()} className="grid aspect-[4/5] w-full place-items-center rounded-2xl border border-dashed border-[var(--line)] text-center">
            <span>
              <span className="block text-base font-semibold">{kind === 'story' ? 'Сторизи 24-соата' : 'Акс ё видео'}</span>
              <span className="mt-1 block text-sm text-[var(--muted)]">Аз галерея интихоб кунед</span>
            </span>
          </button>
        </div>
      )}

      {step === 'edit' && preview && (
        <div className="mt-4">
          <img src={preview} alt="" className="max-h-[58vh] w-full rounded-xl object-contain bg-black" style={{ filter: css, aspectRatio: aspect === 'square' ? '1 / 1' : aspect === 'portrait' ? '4 / 5' : 'auto' }} />
          {kind === 'post' && (
            <div className="mt-3 flex gap-2">
              {ASPECTS.map((item) => (
                <button key={item.id} onClick={() => setAspect(item.id)} className={`rounded-full px-3 py-1 text-sm ${aspect === item.id ? 'bg-[var(--text)] text-[var(--bg)]' : 'border border-[var(--line)]'}`}>
                  {item.name}
                </button>
              ))}
            </div>
          )}
          <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-2">
            {FILTERS.map((item) => (
              <button key={item.id} onClick={() => setFilter(item.id)} className="w-16 shrink-0 text-center">
                <img src={preview} alt="" style={{ filter: item.css }} className={`h-16 w-16 rounded-md object-cover ${filter === item.id ? 'ring-2 ring-[var(--text)]' : ''}`} />
                <span className="mt-1 block text-[11px]">{item.name}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={reset} className="flex-1 rounded-xl border border-[var(--line)] py-3 text-sm font-semibold">Бекор</button>
            <button onClick={() => setStep('details')} className="flex-1 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white">Идома</button>
          </div>
        </div>
      )}

      {step === 'details' && (
        <div className="mt-4">
          {preview && file?.type.startsWith('video/') && <video src={preview} className="max-h-[42vh] w-full rounded-xl bg-black" controls playsInline />}
          {preview && file?.type.startsWith('image/') && <img src={preview} alt="" className="max-h-[42vh] w-full rounded-xl object-cover" style={{ filter: css }} />}
          {kind === 'post' && (
            <>
              <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={2200} rows={4} placeholder="Матн, #хештег ва @ном..." className="mt-4 w-full resize-none border-b border-[var(--line)] py-2" />
              {tags.length > 0 && <div className="mt-2 text-xs text-[var(--accent)]">{tags.map((tag) => `#${tag}`).join(' ')}</div>}
              <input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={80} placeholder="Ҷойгиршавӣ" className="mt-3 w-full border-b border-[var(--line)] py-2" />
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                <button onClick={locate} className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1 text-xs">Макони ман</button>
                {PLACES.map((place) => (
                  <button key={place} onClick={() => setLocation(place)} className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1 text-xs">{place}</button>
                ))}
              </div>
            </>
          )}
          {kind === 'story' && <p className="mt-3 text-sm text-[var(--muted)]">Сториз баъд аз 24 соат худаш нест мешавад. Шумо мебинед, ки кӣ тамошо кард.</p>}
          <div className="mt-5 flex gap-2">
            <button onClick={() => setStep(file?.type.startsWith('video/') ? 'pick' : 'edit')} className="flex-1 rounded-xl border border-[var(--line)] py-3 text-sm font-semibold">Бозгашт</button>
            <button onClick={publish} disabled={busy} className="flex-1 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? 'Бор мешавад...' : 'Нашр кардан'}
            </button>
          </div>
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/*,video/mp4,video/webm" hidden onChange={onFile} />
    </div>
  )
}

function videoDuration(url) {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => resolve(video.duration)
    video.onerror = () => resolve(0)
    video.src = url
  })
}

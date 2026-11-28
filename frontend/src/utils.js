export const FILTERS = [
  { id: 'normal', name: 'Аслӣ', css: 'none' },
  { id: 'clarendon', name: 'Clarendon', css: 'contrast(1.2) saturate(1.35)' },
  { id: 'moon', name: 'Moon', css: 'grayscale(1) contrast(1.1) brightness(1.1)' },
  { id: 'lark', name: 'Lark', css: 'contrast(0.9) saturate(1.15) brightness(1.12)' },
  { id: 'reyes', name: 'Reyes', css: 'sepia(0.22) brightness(1.1) contrast(0.85) saturate(0.75)' },
  { id: 'juno', name: 'Juno', css: 'sepia(0.12) contrast(1.15) saturate(1.4)' },
  { id: 'aden', name: 'Aden', css: 'sepia(0.2) brightness(1.15) saturate(0.85) hue-rotate(-10deg)' },
  { id: 'inkwell', name: 'Inkwell', css: 'grayscale(1) contrast(1.1) brightness(1.05)' },
]

export const ASPECTS = [
  { id: 'original', name: 'Аслӣ' },
  { id: 'square', name: '1:1' },
  { id: 'portrait', name: '4:5' },
]

export const PLACES = ['Душанбе', 'Хуҷанд', 'Хоруғ', 'Бохтар', 'Искандаркӯл', 'Варзоб', 'Помир']

export function parseHash() {
  const hash = window.location.hash.replace(/^#/, '')
  const [pathname = '/', query = ''] = hash.split('?')
  const parts = pathname.split('/').filter(Boolean).map((segment) => {
    try { return decodeURIComponent(segment) } catch { return segment }
  })
  return { parts, query }
}

export function navigate(to) {
  const raw = to.startsWith('/') ? to : `/${to}`
  const [pathname, query] = raw.split('?')
  const encoded = pathname
    .split('/')
    .map((segment, index) => (index === 0 ? segment : encodeURIComponent(segment)))
    .join('/')
  const next = encoded + (query ? `?${query}` : '')
  if (window.location.hash === `#${next}`) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  window.location.hash = next
}

export function timeAgo(timestamp) {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
  if (seconds < 45) return 'ҳозир'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} дақ`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} соат`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} рӯз`
  return new Date(timestamp).toLocaleDateString('tg-TJ')
}

export function displayName(user) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.username || ''
}

export async function sharePost(post) {
  const link = `${location.origin}${location.pathname}#/p/${post.id}`
  const text = post.caption ? post.caption.slice(0, 160) : 'Mini Instagram'
  try {
    const mod = await import('@twa-dev/sdk')
    const WebApp = mod.default || mod.WebApp
    if (WebApp?.initData) {
      WebApp.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`)
      return 'telegram'
    }
  } catch { /* outside Telegram */ }
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Mini Instagram', text, url: link })
      return 'share'
    } catch {
      return 'cancel'
    }
  }
  await navigator.clipboard.writeText(link)
  return 'copy'
}

export async function renderImage(file, { filter = 'none', aspect = 'original' } = {}) {
  if (!file.type.startsWith('image/')) return file
  const image = await createImageBitmap(file)
  const maxEdge = 1080
  let width = image.width
  let height = image.height
  if (aspect === 'square') {
    width = maxEdge
    height = maxEdge
  } else if (aspect === 'portrait') {
    width = maxEdge
    height = Math.round(maxEdge * 1.25)
  } else {
    const scale = Math.min(1, maxEdge / Math.max(image.width, image.height))
    width = Math.max(1, Math.round(image.width * scale))
    height = Math.max(1, Math.round(image.height * scale))
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.filter = filter
  const ratio = image.width / image.height
  const target = width / height
  let sx = 0
  let sy = 0
  let sw = image.width
  let sh = image.height
  if (aspect !== 'original') {
    if (ratio > target) {
      sw = image.height * target
      sx = (image.width - sw) / 2
    } else {
      sh = image.width / target
      sy = (image.height - sh) / 2
    }
  }
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86))
  image.close?.()
  if (!blob) return file
  return new File([blob], 'post.webp', { type: 'image/webp' })
}

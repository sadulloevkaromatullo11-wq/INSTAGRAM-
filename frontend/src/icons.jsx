function base({ size = 26, filled = false, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={filled ? 0 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export function IconHome({ filled }) {
  return base({
    filled,
    children: filled
      ? <path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5.5v-6.5h-5V22H4a1 1 0 0 1-1-1z" />
      : <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />,
  })
}

export function IconSearch({ filled }) {
  return base({
    filled,
    children: (
      <>
        <circle cx="11" cy="11" r="6.5" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'var(--bg)' : 'currentColor'} strokeWidth="1.8" />
        <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" />
      </>
    ),
  })
}

export function IconPlus() {
  return base({ size: 22, children: <path d="M12 5v14M5 12h14" /> })
}

export function IconHeart({ filled, size = 26 }) {
  return base({
    size,
    filled,
    children: <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" />,
  })
}

export function IconUser({ filled }) {
  return base({
    filled,
    children: filled
      ? <><circle cx="12" cy="8" r="3.2" /><path d="M5 19c1.2-3 3.4-4.5 7-4.5S17.8 16 19 19" /></>
      : <><circle cx="12" cy="8" r="3.2" /><path d="M5.5 19.2c1.1-3 3.2-4.5 6.5-4.5s5.4 1.5 6.5 4.5" /></>,
  })
}

export function IconComment() {
  return base({ children: <path d="M6 17.5 4 20V6.8A1.8 1.8 0 0 1 5.8 5h12.4A1.8 1.8 0 0 1 20 6.8v8.4a1.8 1.8 0 0 1-1.8 1.8H8z" /> })
}

export function IconSend() {
  return base({ children: <path d="M4 12 20 4l-6.2 16-2.3-6.2z" /> })
}

export function IconClose({ size = 26 }) {
  return base({ size, children: <path d="M6 6l12 12M18 6 6 18" /> })
}

export function IconBack() {
  return base({ size: 26, children: <path d="M15 5 8 12l7 7" /> })
}

export function IconMore() {
  return base({ size: 22, children: <><circle cx="6" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="18" cy="12" r="1.2" fill="currentColor" /></> })
}

export function IconPlay() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" aria-hidden="true">
      <path d="M8 5v14l12-7z" />
    </svg>
  )
}

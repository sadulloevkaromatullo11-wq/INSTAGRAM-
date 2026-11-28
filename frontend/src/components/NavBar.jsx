import { useApp } from '../context.jsx'
import { IconHeart, IconHome, IconPlus, IconSearch, IconUser } from '../icons.jsx'
import { navigate } from '../utils.js'

const items = [
  { id: 'home', path: '/', label: 'Асос', icon: IconHome },
  { id: 'explore', path: '/explore', label: 'Ҷустуҷӯ', icon: IconSearch },
  { id: 'create', path: '/create', label: 'Эҷод', icon: null },
  { id: 'notifications', path: '/notifications', label: 'Огоҳӣ', icon: IconHeart },
  { id: 'profile', path: '/profile', label: 'Профил', icon: IconUser },
]

export function NavBar() {
  const { route, hideNav, unread } = useApp()
  if (hideNav) return null
  const head = route.parts[0] || 'home'
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur safe-bottom">
      <div className="grid h-14 grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {items.map((item) => {
          const active = item.id === 'home' ? !route.parts[0] : head === item.id
          const Icon = item.icon
          return (
            <button key={item.id} aria-label={item.label} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.path)} className={`relative grid place-items-center ${active ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}>
              {item.id === 'create' ? (
                <span className={`grid h-7 w-7 place-items-center rounded-lg border-2 ${active ? 'border-[var(--text)]' : 'border-current'}`}>
                  <IconPlus />
                </span>
              ) : <Icon filled={active} />}
              {item.id === 'notifications' && unread > 0 && (
                <span className="absolute right-[calc(50%-16px)] top-2 grid min-w-4 place-items-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold leading-4 text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

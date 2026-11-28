import { Component } from 'react'
import { AppProvider, useApp } from './context.jsx'
import { NavBar } from './components/NavBar.jsx'
import { Create } from './screens/Create.jsx'
import { Explore, TagScreen } from './screens/Explore.jsx'
import { Home } from './screens/Home.jsx'
import { Notifications } from './screens/Notifications.jsx'
import { PostPage } from './screens/PostPage.jsx'
import { Profile } from './screens/Profile.jsx'

export default function App() {
  return (
    <AppProvider>
      <Boundary>
        <Shell />
      </Boundary>
    </AppProvider>
  )
}

function Shell() {
  const { ready, authError, retry, route, me, toast } = useApp()
  if (!ready) return <Splash label="Кушода истодааст..." />
  if (authError || !me) {
    return (
      <Splash label={authError || 'Ворид нашуд'}>
        <button onClick={retry} className="mt-4 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black">Аз нав</button>
      </Splash>
    )
  }
  const [head, arg] = route.parts
  let screen = <Home />
  if (head === 'explore') screen = <Explore />
  else if (head === 'create') screen = <Create />
  else if (head === 'notifications') screen = <Notifications />
  else if (head === 'profile') screen = <Profile />
  else if (head === 'u' && arg) screen = <Profile username={arg} />
  else if (head === 'p' && arg) screen = <PostPage id={arg} />
  else if (head === 't' && arg) screen = <TagScreen tag={arg} />

  return (
    <div className="min-h-dvh bg-neutral-950">
      <div className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-[var(--bg)] text-[var(--text)] shadow-2xl">
        <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))]">{screen}</div>
        <NavBar />
        {toast && (
          <div className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-neutral-800 px-4 py-2 text-sm text-white shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  )
}

function Splash({ label, children }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-black px-6 text-center text-white">
      <div>
        <div className="logo text-4xl">Mini Instagram</div>
        <p className="mt-3 text-sm text-neutral-400">{label}</p>
        {children}
      </div>
    </div>
  )
}

class Boundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="grid min-h-dvh place-items-center bg-black px-6 text-center text-white">
          <div>
            <div className="text-lg font-semibold">Хатогӣ рӯй дод</div>
            <p className="mt-2 text-sm text-neutral-400">{this.state.error.message}</p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

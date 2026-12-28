import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/Icon'
import { applyBackground } from './background'
import { useSettings } from './data'
import { SyncBanner } from './SyncBanner'

const TABS: { to: string; label: string; icon: IconName; also?: string }[] = [
  { to: '/', label: 'Train', icon: 'barbell', also: '/train' },
  { to: '/workouts', label: 'Workouts', icon: 'list' },
  { to: '/exercises', label: 'Exercises', icon: 'book' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
]

export function Layout() {
  const { pathname } = useLocation()
  const scroller = useRef<HTMLElement>(null)
  const background = useSettings().data?.background
  useEffect(() => {
    if (background) applyBackground(background)
  }, [background])
  // The page scrolls on phones, the panel beside the sidebar on wider screens.
  useEffect(() => {
    window.scrollTo(0, 0)
    scroller.current?.scrollTo(0, 0)
  }, [pathname])

  const link = 'flex items-center font-semibold rounded-2xl'
  return (
    <>
      {/*
        iOS 26 blurs the top of home-screen apps, unless a solid, full-width bar
        over 10px tall is fixed there. The backdrop is moved down to end in the
        same flat colour at the top, so the bar can't be seen.
      */}
      <div className="glass-backdrop md:room fixed inset-0 -z-10 [--light-y:45%]" />
      <div className="fixed inset-x-0 top-0 z-20 h-3 bg-[var(--mid)] md:hidden" />
      <div className="md:glass-backdrop md:fixed md:inset-5 md:mx-auto md:grid md:max-w-6xl md:grid-cols-[13.5rem_minmax(0,1fr)] md:overflow-hidden md:rounded-[32px] md:border md:border-line md:shadow-2xl">
        <header className="flex h-14 items-center justify-between px-4 md:h-auto md:flex-col md:items-stretch md:justify-start md:overflow-y-auto md:bg-inset md:p-4">
          <NavLink to="/" className="flex items-center gap-2 py-2 text-2xl font-extrabold tracking-wide md:mb-5 md:px-3">
            <span className="text-accent"><Icon name="barbell" size={28} /></span>PRGM
          </NavLink>
          <nav aria-label="Main"
            className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-10 grid grid-cols-4 gap-1 rounded-[26px] border border-line bg-solid/90 p-1.5 shadow-lg backdrop-blur-xl md:static md:grid-cols-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
            {TABS.map(({ to, label, icon, also }) => (
              <NavLink key={to} to={to} end={to === '/'}
                className={({ isActive }) => `${link} min-h-13 flex-col justify-center gap-0.5 text-[13px] md:min-h-12 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${
                  isActive || pathname === also ? 'bg-raised' : 'hover:bg-surface'}`}>
                <Icon name={icon} />{label}
              </NavLink>
            ))}
          </nav>
          <NavLink to="/settings"
            className={({ isActive }) => `${link} size-11 justify-center md:mt-auto md:h-12 md:w-auto md:shrink-0 md:justify-start md:gap-3 md:px-3 ${isActive ? 'bg-raised' : 'hover:bg-surface'}`}>
            <Icon name="settings" /><span className="sr-only md:not-sr-only">Settings</span>
          </NavLink>
        </header>
        <main ref={scroller} className="px-4 pb-32 md:overflow-y-auto md:p-6">
          <div className="mx-auto max-w-3xl">
            <SyncBanner />
            <Outlet />
          </div>
        </main>
      </div>
    </>
  )
}

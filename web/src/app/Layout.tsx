import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/Icon'
import { useSettings } from './data'

const TABS: { to: string; label: string; icon: IconName; also?: string }[] = [
  { to: '/', label: 'Train', icon: 'barbell', also: '/train' },
  { to: '/workouts', label: 'Workouts', icon: 'list' },
  { to: '/exercises', label: 'Exercises', icon: 'book' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
]

export function Layout() {
  const { pathname } = useLocation()
  const theme = useSettings().data?.theme
  useEffect(() => {
    if (!theme) return
    if (theme === 'system') delete document.documentElement.dataset.appTheme
    else document.documentElement.dataset.appTheme = theme
  }, [theme])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 sm:pb-12">
      <header className="flex h-14 items-center gap-1">
        <NavLink to="/" className="mr-auto py-2 text-lg font-extrabold">prgm</NavLink>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] sm:static sm:flex sm:border-0"
        >
          {TABS.map(({ to, label, icon, also }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-medium sm:min-h-11 sm:px-3 sm:text-[15px] ${
                  isActive || pathname === also ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
            >
              <span className="sm:hidden"><Icon name={icon} /></span>
              {label}
            </NavLink>
          ))}
        </nav>
        <NavLink
          to="/settings"
          aria-label="Settings"
          className={({ isActive }) => `grid size-11 place-items-center ${isActive ? 'text-accent' : 'text-muted hover:text-ink'}`}
        >
          <Icon name="settings" />
        </NavLink>
      </header>
      <main><Outlet /></main>
    </div>
  )
}

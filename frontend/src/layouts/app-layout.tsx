import { Droplets, LogIn, LogOut } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { LoginDialog } from '@/components/login-dialog'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth'
import { useLiveContext } from '@/lib/live-context'
import { cn } from '@/lib/utils'

const nav: { to: string; label: string }[] = [
  { to: '/', label: 'Loyiha' },
  { to: '/panel', label: 'Panel' },
  { to: '/history', label: 'Tarix' },
  { to: '/settings', label: 'Sozlamalar' },
]

export function AppLayout() {
  const { isAdmin, authRequired, openLogin, logout } = useAuth()
  const { connected, devices, deviceId, selectDevice } = useLiveContext()
  const landing = useLocation().pathname === '/' // landing o'z kengligini o'zi boshqaradi
  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <div className="headline flex items-center gap-2 text-lg">
            <Droplets className="size-5" /> Aqlli sug'orish
          </div>
          <nav className="order-last -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:mx-0 sm:w-auto" aria-label="Bo'limlar">
            {nav.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'whitespace-nowrap border-b-2 border-transparent px-2 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground',
                    isActive && 'border-primary text-foreground',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {devices.length > 1 && (
              <select
                className="h-8 rounded-md border bg-background px-2 text-sm"
                value={deviceId ?? ''}
                onChange={(e) => selectDevice(e.target.value)}
                aria-label="Qurilma"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>{d.name || d.id}</option>
                ))}
              </select>
            )}
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
              <span className={cn('size-2 rounded-full', connected ? 'bg-plant' : 'border border-muted-foreground')} />
              <span className="hidden sm:inline">{connected ? 'Jonli' : 'Ulanmoqda'}</span>
            </span>
            <ThemeToggle />
            {authRequired &&
              (isAdmin ? (
                <Button variant="outline" size="sm" onClick={logout}><LogOut /> Chiqish</Button>
              ) : (
                <Button variant="outline" size="sm" onClick={openLogin}><LogIn /> Kirish</Button>
              ))}
          </div>
        </div>
      </header>
      <main className={landing ? undefined : 'mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12'}>
        <Outlet />
      </main>
      <LoginDialog />
    </div>
  )
}

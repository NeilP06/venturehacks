import { useNavigate, useLocation } from 'react-router-dom'
import { MapTrifold, Gear, Path } from '@phosphor-icons/react'
import { Button } from './ui/button'

export default function Layout({ children, routeCount = 0 }) {
  const navigate = useNavigate()
  const location = useLocation()

  const navItems = [
    { path: '/', label: 'Dashboard', icon: MapTrifold },
    { path: '/settings', label: 'Territory', icon: Gear },
  ]

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-card/90 px-4 backdrop-blur-sm z-30">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="text-sm font-medium tracking-tight text-foreground font-['IBM_Plex_Mono'] hover:opacity-80 transition-opacity"
          >
            vantage
          </button>
          <div className="h-4 w-px bg-border" />
          <nav className="flex items-center gap-0.5">
            {navItems.map(({ path, label, icon: Icon }) => {
              const isActive = location.pathname === path
              return (
                <button
                  key={path}
                  onClick={() => navigate(path)}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs tracking-wide transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-accent text-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" weight={isActive ? 'fill' : 'regular'} />
                  {label}
                </button>
              )
            })}
          </nav>
        </div>

        {routeCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/route')}
            className="gap-2 h-7 text-xs"
          >
            <Path className="h-3.5 w-3.5" weight="bold" />
            Route
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground font-['IBM_Plex_Mono']">
              {routeCount}
            </span>
          </Button>
        )}
      </header>

      <main className="flex-1 overflow-hidden">
        {children}
      </main>
    </div>
  )
}

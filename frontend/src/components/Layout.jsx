import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Lightning, MapTrifold, Gear, Bell, Path, X, Crosshair } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { newStormNotification } from '@/lib/mockData'

function Notification({ notif, onDismiss, onScanNow }) {
  return (
    <div className="slide-up fixed bottom-6 right-6 z-50 w-80 rounded-lg border border-zinc-700/60 bg-card shadow-2xl">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="relative flex h-8 w-8 items-center justify-center rounded bg-orange-500/15">
              <Lightning className="h-4 w-4 text-orange-400" weight="fill" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-card animate-ping" />
            </div>
            <div>
              <p className="text-[10px] font-semibold text-orange-400 uppercase tracking-widest">Storm Alert</p>
              <p className="text-sm font-medium text-foreground mt-0.5">
                {notif.city}, {notif.state} {notif.zip}
              </p>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="text-muted-foreground hover:text-foreground transition-colors mt-0.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Hail size:</span>
            <Badge variant="orange">{notif.hailSize}&quot; hail</Badge>
          </div>
          <Button size="sm" variant="orange" onClick={onScanNow}>
            <Crosshair className="h-3 w-3" weight="bold" />
            Scan Now
          </Button>
        </div>
      </div>
    </div>
  )
}


export default function Layout({ children, routeCount = 0 }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [showNotif, setShowNotif] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShowNotif(true), 4000)
    return () => clearTimeout(timer)
  }, [])

  const handleScanNow = useCallback(() => {
    setShowNotif(false)
    navigate('/scan/storm-002')
  }, [navigate])

  const navItems = [
    { path: '/', label: 'Dashboard', icon: MapTrifold },
    { path: '/settings', label: 'Territory', icon: Gear },
  ]

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Top Nav */}
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-card/90 px-4 backdrop-blur-sm z-30">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Lightning className="h-4 w-4 text-foreground" weight="fill" />
            <span className="text-sm font-semibold tracking-tight text-foreground font-['IBM_Plex_Mono']">
              CHASR
            </span>
          </div>
          <div className="h-4 w-px bg-border" />
          <nav className="flex items-center gap-0.5">
            {navItems.map(({ path, label, icon: Icon }) => {
              const isActive = location.pathname === path
              return (
                <button
                  key={path}
                  onClick={() => navigate(path)}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium tracking-wide transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-accent text-foreground'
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

        <div className="flex items-center gap-2">
          {routeCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/route')}
              className="gap-2 h-7 text-xs"
            >
              <Path className="h-3.5 w-3.5" weight="bold" />
              Route
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground font-['IBM_Plex_Mono']">
                {routeCount}
              </span>
            </Button>
          )}
          <button
            onClick={() => setShowNotif((v) => !v)}
            className="relative flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            <Bell className="h-4 w-4" weight={showNotif ? 'fill' : 'regular'} />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-orange-500" />
          </button>
          <div className="h-7 w-7 rounded bg-secondary flex items-center justify-center border border-border">
            <span className="text-[10px] font-semibold text-foreground font-['IBM_Plex_Mono']">JD</span>
          </div>
        </div>
      </header>

      {/* Tagline strip */}
      <div className="shrink-0 flex items-center justify-center border-b border-border/50 py-1 bg-background">
        <span className="text-[10px] text-muted-foreground/50 tracking-[0.3em] uppercase">
          Roofing Intelligence Platform
        </span>
      </div>

      {/* Page content */}
      <main className="flex-1 overflow-hidden">
        {children}
      </main>

      {/* Storm Notification */}
      {showNotif && (
        <Notification
          notif={newStormNotification}
          onDismiss={() => setShowNotif(false)}
          onScanNow={handleScanNow}
        />
      )}
    </div>
  )
}

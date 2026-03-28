import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CloudLightning, Map, Settings, Bell, Route, X, Zap } from 'lucide-react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { newStormNotification } from '@/lib/mockData'

function Notification({ notif, onDismiss, onScanNow }) {
  return (
    <div className="slide-up fixed bottom-6 right-6 z-50 w-80 rounded-lg border border-orange-500/30 bg-card shadow-2xl shadow-orange-500/10">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-orange-500/15">
              <Zap className="h-4 w-4 text-orange-400" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-orange-500 ring-2 ring-card animate-ping" />
            </div>
            <div>
              <p className="text-xs font-semibold text-orange-400 uppercase tracking-wider">New Storm Alert</p>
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
            <Zap className="h-3 w-3" />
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
    { path: '/', label: 'Dashboard', icon: Map },
    { path: '/settings', label: 'Territory', icon: Settings },
  ]

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Top Nav */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm z-30">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15">
              <CloudLightning className="h-4 w-4 text-primary" />
            </div>
            <span className="text-sm font-bold tracking-tight text-foreground">
              Storm<span className="text-primary">Sight</span>
            </span>
          </div>
          <div className="h-4 w-px bg-border" />
          <nav className="flex items-center gap-1">
            {navItems.map(({ path, label, icon: Icon }) => {
              const isActive = location.pathname === path
              return (
                <button
                  key={path}
                  onClick={() => navigate(path)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-accent text-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {routeCount > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/route')}
              className="gap-2 h-8 text-xs"
            >
              <Route className="h-3.5 w-3.5" />
              Route
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                {routeCount}
              </span>
            </Button>
          )}
          <button
            onClick={() => setShowNotif((v) => !v)}
            className="relative flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-orange-500" />
          </button>
          <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center">
            <span className="text-xs font-semibold text-primary">JD</span>
          </div>
        </div>
      </header>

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

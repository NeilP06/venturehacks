import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import { AlertTriangle, Clock, Home, Scan, Globe } from 'lucide-react'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'
import { TabsList, TabsTrigger } from './ui/tabs'
import { stormEvents, myZipCodes } from '@/lib/mockData'
import { cn } from '@/lib/utils'

const severityColor = {
  light: '#22c55e',
  moderate: '#eab308',
  heavy: '#f97316',
  severe: '#ef4444',
}

const severityBadgeVariant = {
  light: 'green',
  moderate: 'yellow',
  heavy: 'orange',
  severe: 'red',
}

function formatTime(hoursAgo) {
  if (hoursAgo < 1) return 'Just now'
  if (hoursAgo === 1) return '1 hour ago'
  if (hoursAgo < 24) return `${hoursAgo}h ago`
  return `${Math.floor(hoursAgo / 24)}d ago`
}

function MapFlyTo({ storm }) {
  const map = useMap()
  useEffect(() => {
    if (storm) {
      map.flyTo([storm.lat, storm.lng], 12, { duration: 1.2 })
    }
  }, [storm, map])
  return null
}

function StormCard({ storm, isActive, onClick, onScan }) {
  const inTerritory = myZipCodes.includes(storm.zip)
  const isHighValue = storm.hailSize >= 1.0

  return (
    <div
      onClick={onClick}
      className={cn(
        'relative rounded-lg border p-3.5 cursor-pointer transition-all duration-150',
        isActive
          ? 'border-primary/60 bg-primary/5 shadow-sm shadow-primary/10'
          : inTerritory
            ? 'border-blue-500/30 bg-blue-500/5 hover:border-blue-500/50 hover:bg-blue-500/8'
            : 'border-border bg-card hover:border-border/80 hover:bg-muted/30',
      )}
    >
      {/* Territory indicator stripe */}
      {inTerritory && (
        <div className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full bg-blue-400" />
      )}

      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-semibold text-foreground">
              {storm.city}, {storm.state}
            </span>
            {isHighValue && (
              <Badge variant="orange" className="text-[10px] px-1.5 py-0">
                High Value
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">{storm.zip}</span>
        </div>
        <Badge variant={severityBadgeVariant[storm.severity]} className="shrink-0">
          {storm.hailSize}&quot;
        </Badge>
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {formatTime(storm.hoursAgo)}
        </span>
        <span className="flex items-center gap-1">
          <Home className="h-3 w-3" />
          {storm.propertiesAffected.toLocaleString()} properties
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: severityColor[storm.severity] }}
          />
          {storm.radius} mi radius
        </span>
      </div>

      <Button
        size="sm"
        className="w-full h-8 text-xs font-semibold"
        onClick={(e) => { e.stopPropagation(); onScan() }}
      >
        <Scan className="h-3.5 w-3.5" />
        Scan This Area
      </Button>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="rounded-lg border border-border bg-card p-3.5 space-y-2.5">
      <div className="flex justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-12" />
        </div>
        <Skeleton className="h-5 w-12 rounded-md" />
      </div>
      <div className="flex gap-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-8 w-full rounded-md" />
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('all')
  const [activeStorm, setActiveStorm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [events, setEvents] = useState([])
  const cardRefs = useRef({})

  useEffect(() => {
    const t = setTimeout(() => {
      setEvents(stormEvents)
      setLoading(false)
    }, 900)
    return () => clearTimeout(t)
  }, [])

  const territoryEvents = events.filter((s) => myZipCodes.includes(s.zip))
  const territoryCount = territoryEvents.length
  const newSinceLogin = events.filter((s) => myZipCodes.includes(s.zip) && s.hoursAgo < 6).length

  const filtered = events.filter((s) => {
    if (activeTab === 'territory') return myZipCodes.includes(s.zip)
    if (activeTab === 'highvalue') return s.hailSize >= 1.0
    return true
  })

  const handleMapClick = useCallback((storm) => {
    setActiveStorm(storm)
    const el = cardRefs.current[storm.id]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [])

  const emptyState = !loading && filtered.length === 0

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="flex w-[340px] shrink-0 flex-col border-r border-border bg-card">
        {/* Alert Banner */}
        <div className="border-b border-border bg-red-500/8 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-5 w-5 shrink-0 items-center justify-center">
              <span className="pulse-dot relative flex h-2.5 w-2.5 rounded-full bg-red-500" />
            </div>
            <div>
              <p className="text-xs font-semibold text-red-400">
                {newSinceLogin} new storm{newSinceLogin !== 1 ? 's' : ''} in your territory
              </p>
              <p className="text-[11px] text-muted-foreground">
                {territoryCount} active event{territoryCount !== 1 ? 's' : ''} across your zip codes
              </p>
            </div>
            <AlertTriangle className="ml-auto h-4 w-4 shrink-0 text-red-400" />
          </div>
        </div>

        {/* Tabs */}
        <div className="px-3 pt-3 pb-2">
          <TabsList className="w-full gap-0">
            {[
              { value: 'all', label: 'All Events' },
              { value: 'territory', label: 'My Territory' },
              { value: 'highvalue', label: 'High Value' },
            ].map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                activeValue={activeTab}
                onValueChange={setActiveTab}
                className="flex-1 text-[11px]"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {/* Storm Cards */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)
          ) : emptyState ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <Globe className="h-10 w-10 text-muted-foreground/40" />
              <div>
                <p className="text-sm font-medium text-foreground">No storms in your territory</p>
                <p className="text-xs text-muted-foreground mt-1">
                  No recent events match your saved zip codes.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setActiveTab('all')}>
                Browse All Events
              </Button>
            </div>
          ) : (
            filtered.map((storm) => (
              <div key={storm.id} ref={(el) => (cardRefs.current[storm.id] = el)}>
                <StormCard
                  storm={storm}
                  isActive={activeStorm?.id === storm.id}
                  onClick={() => setActiveStorm(storm)}
                  onScan={() => navigate(`/scan/${storm.id}`)}
                />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <MapContainer
          center={[33.15, -96.76]}
          zoom={10}
          className="h-full w-full"
          zoomControl={true}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap contributors'
          />
          {activeStorm && <MapFlyTo storm={activeStorm} />}
          {events.map((storm) => (
            <CircleMarker
              key={storm.id}
              center={[storm.lat, storm.lng]}
              radius={Math.max(16, storm.radius * 6)}
              pathOptions={{
                color: severityColor[storm.severity],
                fillColor: severityColor[storm.severity],
                fillOpacity: activeStorm?.id === storm.id ? 0.35 : 0.18,
                weight: activeStorm?.id === storm.id ? 2.5 : 1.5,
                opacity: activeStorm?.id === storm.id ? 1 : 0.75,
              }}
              eventHandlers={{ click: () => handleMapClick(storm) }}
            >
              <Popup>
                <div className="space-y-1">
                  <p className="font-semibold text-sm">{storm.city}, {storm.state}</p>
                  <p className="text-xs text-gray-400">{storm.zip}</p>
                  <div className="flex gap-2 text-xs">
                    <span className="text-orange-400 font-medium">{storm.hailSize}&quot; hail</span>
                    <span className="text-gray-400">·</span>
                    <span>{storm.propertiesAffected.toLocaleString()} properties</span>
                  </div>
                  <button
                    onClick={() => navigate(`/scan/${storm.id}`)}
                    className="mt-2 w-full rounded-md bg-blue-600 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
                  >
                    Scan This Area
                  </button>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>

        {/* Map Legend */}
        <div className="absolute bottom-4 left-4 z-[1000] rounded-lg border border-border bg-card/90 backdrop-blur-sm px-3 py-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Hail Severity</p>
          <div className="space-y-1">
            {[
              { label: 'Light (<1")', color: '#22c55e' },
              { label: 'Moderate (1")', color: '#eab308' },
              { label: 'Heavy (1.5")', color: '#f97316' },
              { label: 'Severe (2"+)', color: '#ef4444' },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                <span className="text-[11px] text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

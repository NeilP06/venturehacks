import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import { Warning, Clock, House, MagnifyingGlass, Globe, ArrowRight } from '@phosphor-icons/react'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'
import { TabsList, TabsTrigger } from './ui/tabs'
import { stormEvents } from '@/lib/mockData'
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
  if (hoursAgo === 1) return '1h ago'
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

function StormCard({ storm, isActive, onClick, onScan, myZipCodes }) {
  const inTerritory = myZipCodes.includes(storm.zip)
  const isHighValue = storm.hailSize >= 1.0

  return (
    <div
      onClick={onClick}
      className={cn(
        'relative rounded border p-3 cursor-pointer transition-all duration-150',
        isActive
          ? 'border-zinc-500 bg-accent'
          : inTerritory
            ? 'border-zinc-600/50 bg-zinc-800/30 hover:border-zinc-600 hover:bg-zinc-800/50'
            : 'border-border bg-card hover:border-zinc-600/50 hover:bg-accent/40',
      )}
    >
      {inTerritory && (
        <div className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full bg-zinc-400" />
      )}

      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-foreground">
              {storm.city}, {storm.state}
            </span>
            {isHighValue && (
              <Badge variant="orange" className="text-[10px] px-1.5 py-0 font-mono">
                HV
              </Badge>
            )}
          </div>
          <span className="text-[11px] text-muted-foreground font-mono">{storm.zip}</span>
        </div>
        <Badge variant={severityBadgeVariant[storm.severity]} className="shrink-0 font-mono tabular-nums">
          {storm.hailSize}&quot;
        </Badge>
      </div>

      <div className="flex items-center gap-3 text-[11px] text-muted-foreground mb-2.5 font-mono">
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {formatTime(storm.hoursAgo)}
        </span>
        <span className="flex items-center gap-1">
          <House className="h-3 w-3" />
          {storm.propertiesAffected.toLocaleString()}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: severityColor[storm.severity] }}
          />
          {storm.radius}mi
        </span>
      </div>

      <Button
        size="sm"
        variant="secondary"
        className="w-full h-7 text-xs font-medium gap-1.5 border border-border"
        onClick={(e) => { e.stopPropagation(); onScan() }}
      >
        <MagnifyingGlass className="h-3 w-3" weight="bold" />
        Scan Area
        <ArrowRight className="h-3 w-3 ml-auto" />
      </Button>
    </div>
  )
}

function ZipFilter({ value, onChange }) {
  return (
    <div className="px-3 pb-2">
      <div className="relative">
        <MagnifyingGlass className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Filter by city or zip..."
          className="w-full h-8 rounded border border-border bg-input pl-8 pr-3 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        {value && (
          <button
            onClick={() => onChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        )}
      </div>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="rounded border border-border bg-card p-3 space-y-2">
      <div className="flex justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-12" />
        </div>
        <Skeleton className="h-5 w-10 rounded" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="h-7 w-full rounded" />
    </div>
  )
}

export default function Dashboard({ territory = [], customEvents = [] }) {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('all')
  const [activeStorm, setActiveStorm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [baseEvents, setBaseEvents] = useState([])
  const [filterText, setFilterText] = useState('')
  const cardRefs = useRef({})

  const myZipCodes = territory.map((t) => t.zip)

  useEffect(() => {
    const t = setTimeout(() => {
      setBaseEvents(stormEvents)
      setLoading(false)
    }, 900)
    return () => clearTimeout(t)
  }, [])

  // Merge base events with user-added custom events (custom first, deduplicated)
  const events = [
    ...customEvents,
    ...baseEvents.filter((e) => !customEvents.find((c) => c.id === e.id)),
  ]

  const territoryEvents = events.filter((s) => myZipCodes.includes(s.zip))
  const newSinceLogin = events.filter((s) => myZipCodes.includes(s.zip) && s.hoursAgo < 6).length

  const filtered = events
    .filter((s) => {
      if (activeTab === 'territory') return myZipCodes.includes(s.zip)
      if (activeTab === 'highvalue') return s.hailSize >= 1.0
      return true
    })
    .filter((s) => {
      if (!filterText) return true
      const q = filterText.toLowerCase()
      return s.city.toLowerCase().includes(q) || s.zip.includes(q) || s.state.toLowerCase().includes(q)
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
      <div className="flex w-[320px] shrink-0 flex-col border-r border-border bg-card">
        {/* Alert Banner */}
        <div className="border-b border-border bg-zinc-900/60 px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-4 w-4 shrink-0 items-center justify-center">
              <span className="pulse-dot relative flex h-2 w-2 rounded-full bg-red-500" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-red-400 uppercase tracking-widest">
                {newSinceLogin} new event{newSinceLogin !== 1 ? 's' : ''} in territory
              </p>
              <p className="text-[11px] text-muted-foreground font-mono">
                {territoryEvents.length} active across your zip codes
              </p>
            </div>
            <Warning className="ml-auto h-3.5 w-3.5 shrink-0 text-red-400" weight="fill" />
          </div>
        </div>

        {/* Tabs */}
        <div className="px-3 pt-2.5 pb-1">
          <TabsList className="w-full gap-0 h-8">
            {[
              { value: 'all', label: 'All' },
              { value: 'territory', label: 'Territory' },
              { value: 'highvalue', label: 'High Value' },
            ].map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                activeValue={activeTab}
                onValueChange={setActiveTab}
                className="flex-1 text-[11px] tracking-wide"
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {/* Filter */}
        <ZipFilter value={filterText} onChange={setFilterText} />

        {/* Storm Cards */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)
          ) : emptyState ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <Globe className="h-8 w-8 text-muted-foreground/30" />
              <div>
                <p className="text-sm font-medium text-foreground">No storms in territory</p>
                <p className="text-[11px] text-muted-foreground mt-1">No events match your saved zip codes.</p>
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
                  myZipCodes={myZipCodes}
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
                  <p className="text-xs text-gray-400 font-mono">{storm.zip}</p>
                  <div className="flex gap-2 text-xs font-mono">
                    <span className="text-orange-400 font-medium">{storm.hailSize}&quot;</span>
                    <span className="text-gray-400">·</span>
                    <span>{storm.propertiesAffected.toLocaleString()} props</span>
                  </div>
                  <button
                    onClick={() => navigate(`/scan/${storm.id}`)}
                    className="mt-2 w-full rounded bg-zinc-700 py-1.5 text-xs font-medium text-white hover:bg-zinc-600 transition-colors"
                  >
                    Scan This Area
                  </button>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>

        {/* Map Legend */}
        <div className="absolute bottom-4 left-4 z-[1000] rounded border border-border bg-card/90 backdrop-blur-sm px-3 py-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1.5 font-mono">Severity</p>
          <div className="space-y-1">
            {[
              { label: '<1"', color: '#22c55e' },
              { label: '1"', color: '#eab308' },
              { label: '1.5"', color: '#f97316' },
              { label: '2"+', color: '#ef4444' },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                <span className="text-[11px] text-muted-foreground font-mono">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

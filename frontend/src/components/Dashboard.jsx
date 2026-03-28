import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import { MagnifyingGlass, MapPin, Globe, ArrowRight } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

function MapFlyTo({ loc }) {
  const map = useMap()
  if (loc) map.flyTo([loc.lat, loc.lng], 12, { duration: 1 })
  return null
}

function LocationCard({ entry, isActive, onClick, onScan }) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded border p-3 cursor-pointer transition-all duration-150',
        isActive
          ? 'border-zinc-500 bg-accent'
          : 'border-border bg-card hover:border-zinc-600/50 hover:bg-accent/40',
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" weight="fill" />
          <div>
            <span className="text-sm font-medium text-foreground">
              {entry.city}, {entry.state}
            </span>
            <p className="text-[11px] text-muted-foreground font-['IBM_Plex_Mono']">{entry.zip}</p>
          </div>
        </div>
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

export default function Dashboard({ territory = [] }) {
  const navigate = useNavigate()
  const [activeLoc, setActiveLoc] = useState(null)
  const [filterText, setFilterText] = useState('')

  const filtered = territory.filter((t) => {
    if (!filterText) return true
    const q = filterText.toLowerCase()
    return t.city.toLowerCase().includes(q) || t.zip.includes(q) || t.state.toLowerCase().includes(q)
  })

  const mapCenter = territory.length > 0
    ? [
        territory.reduce((s, t) => s + t.lat, 0) / territory.length,
        territory.reduce((s, t) => s + t.lng, 0) / territory.length,
      ]
    : [33.15, -96.76]

  const handleScan = useCallback((entry) => {
    navigate('/scan/live', { state: { location: `${entry.zip}` } })
  }, [navigate])

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="flex w-[300px] shrink-0 flex-col border-r border-border bg-card">
        <div className="border-b border-border px-3 py-3">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono'] mb-2">
            Saved Locations
          </p>
          <div className="relative">
            <MagnifyingGlass className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter locations..."
              className="w-full h-8 rounded border border-border bg-input pl-8 pr-3 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <Globe className="h-8 w-8 text-muted-foreground/30" />
              <div>
                <p className="text-sm font-medium text-foreground">No saved locations</p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Go to Territory to scan and save locations.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => navigate('/settings')}>
                Add Location
              </Button>
            </div>
          ) : (
            filtered.map((entry) => (
              <LocationCard
                key={entry.zip}
                entry={entry}
                isActive={activeLoc?.zip === entry.zip}
                onClick={() => setActiveLoc(entry)}
                onScan={() => handleScan(entry)}
              />
            ))
          )}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <MapContainer center={mapCenter} zoom={10} className="h-full w-full" zoomControl={true}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap contributors'
          />
          {activeLoc && <MapFlyTo loc={activeLoc} />}
          {territory.map((t) => (
            <CircleMarker
              key={t.zip}
              center={[t.lat, t.lng]}
              radius={20}
              pathOptions={{
                color: '#71717a',
                fillColor: activeLoc?.zip === t.zip ? '#a1a1aa' : '#52525b',
                fillOpacity: activeLoc?.zip === t.zip ? 0.4 : 0.2,
                weight: activeLoc?.zip === t.zip ? 2 : 1.5,
              }}
              eventHandlers={{ click: () => setActiveLoc(t) }}
            >
              <Popup>
                <div className="space-y-1">
                  <p className="font-medium text-sm">{t.city}, {t.state}</p>
                  <p className="text-xs text-gray-400 font-mono">{t.zip}</p>
                  <button
                    onClick={() => handleScan(t)}
                    className="mt-2 w-full rounded bg-zinc-700 py-1.5 text-xs font-medium text-white hover:bg-zinc-600 transition-colors"
                  >
                    Scan This Area
                  </button>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </div>
  )
}

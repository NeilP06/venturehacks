import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowLeft, DownloadSimple, DotsSixVertical, Trash, NavigationArrow, MapTrifold } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { cn } from '@/lib/utils'
import { openInGoogleMaps } from '@/lib/googleMaps'
import { exportRoutePdf } from '@/lib/exportPdf'

function ScoreBadgeVariant(score) {
  if (score >= 80) return 'red'
  if (score >= 60) return 'orange'
  if (score >= 40) return 'yellow'
  return 'green'
}

function createNumberedIcon(num, score) {
  const bg = score >= 80 ? '#ef4444' : score >= 60 ? '#f97316' : score >= 40 ? '#eab308' : '#22c55e'
  return L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="
      width:26px;height:26px;border-radius:3px;
      background:${bg};
      border:1.5px solid rgba(255,255,255,0.8);
      display:flex;align-items:center;justify-content:center;
      font-size:10px;font-weight:700;color:white;
      font-family:'IBM Plex Mono',monospace;
      box-shadow:0 2px 8px rgba(0,0,0,0.7);
    ">${num}</div>`,
  })
}

function SortableStop({ stop, index, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-start gap-2.5 rounded border border-border bg-card p-2.5 transition-shadow',
        isDragging && 'shadow-2xl shadow-black/60 opacity-80 z-50 relative border-zinc-500',
      )}
    >
      <button
        className="drag-handle mt-0.5 flex h-7 w-5 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical className="h-4 w-4" />
      </button>

      <div className={cn(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white font-mono',
        stop.damageScore >= 80 ? 'bg-red-500' :
        stop.damageScore >= 60 ? 'bg-orange-500' :
        stop.damageScore >= 40 ? 'bg-yellow-500' : 'bg-green-500',
      )}>
        {index + 1}
      </div>

      <img
        src={stop.roofImage}
        alt="roof"
        className="h-10 w-14 shrink-0 rounded object-cover border border-border"
      />

      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-foreground truncate">{stop.address}</p>
        <p className="text-[11px] text-muted-foreground font-mono">{stop.city}, {stop.state}</p>
        <div className="flex items-center gap-1.5 mt-1">
          <Badge variant={ScoreBadgeVariant(stop.damageScore)} className="text-[10px] font-mono px-1.5">
            {stop.damageScore}
          </Badge>
        </div>
      </div>

      <button
        onClick={() => onRemove(stop.id)}
        className="mt-0.5 text-muted-foreground hover:text-red-400 transition-colors"
      >
        <Trash className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

function PrintableStop({ stop, index }) {
  return (
    <div className="print-page p-8 border border-gray-200" style={{ background: 'white', color: 'black' }}>
      <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-200">
        <div className="flex h-10 w-10 items-center justify-center rounded bg-gray-900 text-white font-bold text-lg font-mono">
          {index + 1}
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{stop.address}</h2>
          <p className="text-gray-500 font-mono text-sm">{stop.city}, {stop.state} {stop.zip}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-3xl font-bold text-gray-900 font-mono">{stop.damageScore}</p>
          <p className="text-xs text-gray-500 uppercase tracking-widest font-mono">Score</p>
        </div>
      </div>
      <div className="flex gap-6">
        <img src={stop.fullImage || stop.roofImage} alt="roof" className="w-64 h-48 object-cover rounded border border-gray-200" />
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-2 text-sm uppercase tracking-wide">AI Analysis</h3>
          <p className="text-gray-700 mb-4 text-sm">{stop.aiSummary}</p>
          <h3 className="font-semibold text-gray-900 mb-2 text-sm uppercase tracking-wide">Damage Found</h3>
          <ul className="space-y-1">
            {(stop.damages || []).map((d, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                <span className="font-bold text-gray-400 font-mono">{i + 1}.</span>
                {d}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {stop.stormCorrelation && (
        <div className="mt-4 p-3 bg-gray-50 rounded border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1 font-mono">Storm Correlation</p>
          <p className="text-sm text-gray-700">{stop.stormCorrelation}</p>
        </div>
      )}
    </div>
  )
}

export default function RoutePlanner({ routeItems, setRouteItems }) {
  const navigate = useNavigate()
  const [items, setItems] = useState(routeItems)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = useCallback(({ active, over }) => {
    if (!over || active.id === over.id) return
    setItems((prev) => {
      const oldIdx = prev.findIndex((i) => i.id === active.id)
      const newIdx = prev.findIndex((i) => i.id === over.id)
      const reordered = arrayMove(prev, oldIdx, newIdx)
      setRouteItems(reordered)
      return reordered
    })
  }, [setRouteItems])

  const removeStop = useCallback((id) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.id !== id)
      setRouteItems(next)
      return next
    })
  }, [setRouteItems])

  const routeCoords = items.map((p) => [p.lat, p.lng])
  const mapCenter = items.length > 0
    ? [items.reduce((s, p) => s + p.lat, 0) / items.length, items.reduce((s, p) => s + p.lng, 0) / items.length]
    : [33.15, -96.76]

  return (
    <>
      {/* Screen */}
      <div className="flex h-full flex-col bg-background">
        {/* Header */}
        <div className="shrink-0 border-b border-border bg-card/90 backdrop-blur-sm px-5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" weight="bold" />
              Results
            </button>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <NavigationArrow className="h-4 w-4 text-foreground" weight="fill" />
              <span className="text-sm font-semibold text-foreground">Route Planner</span>
              <Badge variant="secondary" className="font-mono">{items.length} stops</Badge>
            </div>
          </div>
          <Button onClick={() => exportRoutePdf(items)} className="gap-2 h-8 text-xs" disabled={items.length === 0}>
            <DownloadSimple className="h-4 w-4" weight="bold" />
            Export PDF
          </Button>
        </div>

        {/* Split View */}
        <div className="flex flex-1 overflow-hidden">
          {/* Map */}
          <div className="flex-1 relative">
            {items.length === 0 ? (
              <div className="flex h-full items-center justify-center flex-col gap-3 text-center">
                <NavigationArrow className="h-10 w-10 text-muted-foreground/20" weight="fill" />
                <p className="text-sm text-muted-foreground">No stops added</p>
                <Button size="sm" variant="outline" onClick={() => navigate(-1)}>Add Properties</Button>
              </div>
            ) : (
              <MapContainer center={mapCenter} zoom={12} className="h-full w-full">
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap contributors'
                />
                {items.map((stop, i) => (
                  <Marker key={stop.id} position={[stop.lat, stop.lng]} icon={createNumberedIcon(i + 1, stop.damageScore)}>
                    <Popup>
                      <div>
                        <p className="font-semibold text-sm font-mono">Stop {i + 1}</p>
                        <p className="text-xs text-gray-400">{stop.address}</p>
                        <p className="text-xs mt-1 font-mono">Score: <span className="font-bold">{stop.damageScore}</span></p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
                {routeCoords.length > 1 && (
                  <Polyline
                    positions={routeCoords}
                    pathOptions={{ color: '#71717a', weight: 2, opacity: 0.7, dashArray: '6 4' }}
                  />
                )}
              </MapContainer>
            )}

            {items.length > 0 && (
              <div className="absolute top-4 left-4 z-[1000] rounded border border-border bg-card/90 backdrop-blur-sm px-3 py-2 space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-mono">Summary</p>
                <div className="flex gap-4 text-xs font-mono">
                  <span><span className="font-semibold text-foreground">{items.length}</span> <span className="text-muted-foreground">stops</span></span>
                  <span><span className="font-semibold text-foreground">{Math.round(items.reduce((s, p) => s + p.damageScore, 0) / items.length)}</span> <span className="text-muted-foreground">avg</span></span>
                  <span><span className="font-semibold text-green-400">{items.filter(p => p.claimRec === 'strong').length}</span> <span className="text-muted-foreground">strong</span></span>
                </div>
              </div>
            )}
          </div>

          {/* Stop List */}
          <div className="flex w-[360px] shrink-0 flex-col border-l border-border bg-card">
            <div className="shrink-0 px-3 py-2.5 border-b border-border flex items-center justify-between">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono">
                Stops
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">Drag to reorder</span>
            </div>

            {/* Google Maps CTA */}
            <div className="shrink-0 px-3 py-3 border-b border-border space-y-1.5">
              <div className="flex items-center gap-2">
                <Button
                  className="flex-1 gap-2 h-9 bg-green-600 hover:bg-green-700 text-white border-0"
                  onClick={() => openInGoogleMaps(items)}
                  disabled={items.length < 2}
                >
                  <MapTrifold className="h-4 w-4" weight="fill" />
                  Open in Google Maps
                </Button>
                {items.length > 10 && (
                  <Badge variant="orange" className="shrink-0 text-[10px] font-mono">
                    Top 10 only
                  </Badge>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground font-mono pl-0.5">
                Opens in Google Maps app on mobile
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {items.length === 0 ? (
                <p className="text-center text-xs text-muted-foreground py-8 font-mono">No stops added.</p>
              ) : (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                    {items.map((stop, index) => (
                      <SortableStop key={stop.id} stop={stop} index={index} onRemove={removeStop} />
                    ))}
                  </SortableContext>
                </DndContext>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

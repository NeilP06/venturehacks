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
import { ArrowLeft, Download, GripVertical, Trash2, Navigation, FileText } from 'lucide-react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { cn } from '@/lib/utils'

function ScoreColor(score) {
  if (score >= 80) return 'text-red-400'
  if (score >= 60) return 'text-orange-400'
  if (score >= 40) return 'text-yellow-400'
  return 'text-green-400'
}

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
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="
      width:28px;height:28px;border-radius:50%;
      background:${bg};
      border:2px solid rgba(255,255,255,0.9);
      display:flex;align-items:center;justify-content:center;
      font-size:11px;font-weight:700;color:white;
      box-shadow:0 2px 8px rgba(0,0,0,0.6);
    ">${num}</div>`,
  })
}

function SortableStop({ stop, index, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-start gap-3 rounded-lg border border-border bg-card p-3 transition-shadow',
        isDragging && 'shadow-2xl shadow-black/40 opacity-80 z-50 relative border-primary/30',
      )}
    >
      {/* Drag Handle */}
      <button
        className="drag-handle mt-0.5 flex h-8 w-6 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      {/* Stop Number */}
      <div
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
          stop.damageScore >= 80 ? 'bg-red-500' :
          stop.damageScore >= 60 ? 'bg-orange-500' :
          stop.damageScore >= 40 ? 'bg-yellow-500' : 'bg-green-500',
        )}
      >
        {index + 1}
      </div>

      {/* Roof Thumbnail */}
      <img
        src={stop.roofImage}
        alt="roof"
        className="h-12 w-16 shrink-0 rounded-md object-cover border border-border"
      />

      {/* Details */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{stop.address}</p>
        <p className="text-xs text-muted-foreground">{stop.city}, {stop.state}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <Badge variant={ScoreBadgeVariant(stop.damageScore)} className="text-[10px] font-mono">
            {stop.damageScore}
          </Badge>
          <span className="text-[11px] text-muted-foreground line-clamp-1">{stop.aiSummary.slice(0, 50)}...</span>
        </div>
      </div>

      {/* Remove */}
      <button
        onClick={() => onRemove(stop.id)}
        className="mt-0.5 text-muted-foreground hover:text-red-400 transition-colors"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

function PrintableStop({ stop, index }) {
  return (
    <div className="print-page p-8 border border-gray-200" style={{ background: 'white', color: 'black' }}>
      <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-200">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-900 text-white font-bold text-lg">
          {index + 1}
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{stop.address}</h2>
          <p className="text-gray-500">{stop.city}, {stop.state} {stop.zip}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-3xl font-bold text-gray-900">{stop.damageScore}</p>
          <p className="text-xs text-gray-500 uppercase tracking-wide">Damage Score</p>
        </div>
      </div>
      <div className="flex gap-6">
        <img src={stop.fullImage || stop.roofImage} alt="roof" className="w-64 h-48 object-cover rounded-lg border border-gray-200" />
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-2">AI Analysis</h3>
          <p className="text-gray-700 mb-4">{stop.aiSummary}</p>
          <h3 className="font-semibold text-gray-900 mb-2">Identified Damage</h3>
          <ul className="space-y-1">
            {(stop.damages || []).map((d, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                <span className="font-bold text-gray-400">{i + 1}.</span>
                {d}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {stop.stormCorrelation && (
        <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Storm Correlation</p>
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

  const handleExport = useCallback(() => {
    window.print()
  }, [])

  const routeCoords = items.map((p) => [p.lat, p.lng])
  const mapCenter = items.length > 0
    ? [items.reduce((s, p) => s + p.lat, 0) / items.length, items.reduce((s, p) => s + p.lng, 0) / items.length]
    : [33.15, -96.76]

  return (
    <>
      {/* Print-only content */}
      <div className="print-only" style={{ display: 'none' }}>
        <div className="p-8" style={{ background: 'white', color: 'black' }}>
          <div className="flex items-center gap-3 mb-8 pb-6 border-b-2 border-gray-200">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">StormSight Route Report</h1>
              <p className="text-gray-500 mt-1">{items.length} properties · {new Date().toLocaleDateString()}</p>
            </div>
          </div>
        </div>
        {items.map((stop, i) => (
          <PrintableStop key={stop.id} stop={stop} index={i} />
        ))}
      </div>

      {/* Screen content */}
      <div className="no-print flex h-full flex-col bg-background">
        {/* Header */}
        <div className="shrink-0 border-b border-border bg-card/90 backdrop-blur-sm px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Results
            </button>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Route Planner</span>
              <Badge variant="secondary">{items.length} stops</Badge>
            </div>
          </div>
          <Button onClick={handleExport} className="gap-2" disabled={items.length === 0}>
            <Download className="h-4 w-4" />
            Export PDF
            <FileText className="h-3.5 w-3.5 opacity-70" />
          </Button>
        </div>

        {/* Split View */}
        <div className="flex flex-1 overflow-hidden">
          {/* Map */}
          <div className="flex-1 relative">
            {items.length === 0 ? (
              <div className="flex h-full items-center justify-center flex-col gap-3 text-center">
                <Navigation className="h-12 w-12 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No stops added yet</p>
                <Button size="sm" variant="outline" onClick={() => navigate(-1)}>
                  Add Properties
                </Button>
              </div>
            ) : (
              <MapContainer center={mapCenter} zoom={12} className="h-full w-full">
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap contributors'
                />
                {items.map((stop, i) => (
                  <Marker
                    key={stop.id}
                    position={[stop.lat, stop.lng]}
                    icon={createNumberedIcon(i + 1, stop.damageScore)}
                  >
                    <Popup>
                      <div>
                        <p className="font-semibold text-sm">Stop {i + 1}</p>
                        <p className="text-xs text-gray-400">{stop.address}</p>
                        <p className="text-xs mt-1">
                          Score: <span className="font-bold">{stop.damageScore}</span>
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
                {routeCoords.length > 1 && (
                  <Polyline
                    positions={routeCoords}
                    pathOptions={{
                      color: '#3b82f6',
                      weight: 3,
                      opacity: 0.8,
                      dashArray: '8 4',
                    }}
                  />
                )}
              </MapContainer>
            )}

            {/* Route Stats */}
            {items.length > 0 && (
              <div className="absolute top-4 left-4 z-[1000] rounded-lg border border-border bg-card/90 backdrop-blur-sm px-3 py-2 space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Route Summary</p>
                <div className="flex gap-4 text-xs">
                  <span><span className="font-semibold text-foreground">{items.length}</span> <span className="text-muted-foreground">stops</span></span>
                  <span><span className="font-semibold text-foreground">{Math.round(items.reduce((s, p) => s + p.damageScore, 0) / items.length)}</span> <span className="text-muted-foreground">avg score</span></span>
                  <span><span className="font-semibold text-green-400">{items.filter(p => p.claimRec === 'strong').length}</span> <span className="text-muted-foreground">strong claims</span></span>
                </div>
              </div>
            )}
          </div>

          {/* Stop List */}
          <div className="flex w-[380px] shrink-0 flex-col border-l border-border bg-card">
            <div className="shrink-0 px-4 py-3 border-b border-border flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Stop Order
              </span>
              <span className="text-[11px] text-muted-foreground">Drag to reorder</span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {items.length === 0 ? (
                <p className="text-center text-xs text-muted-foreground py-8">
                  No stops added. Go back to add properties to your route.
                </p>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleDragEnd}
                >
                  <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                    {items.map((stop, index) => (
                      <SortableStop
                        key={stop.id}
                        stop={stop}
                        index={index}
                        onRemove={removeStop}
                      />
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

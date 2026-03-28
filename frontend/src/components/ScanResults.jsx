import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft, Funnel, Path, Warning, CheckCircle, XCircle, ShieldCheck, Plus, Check, BookmarkSimple } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { Progress } from './ui/progress'
import { Skeleton } from './ui/skeleton'
import { Slider } from './ui/slider'
import { Checkbox } from './ui/checkbox'
import { Select, SelectItem } from './ui/select'
import { Sheet, SheetHeader, SheetTitle, SheetContent } from './ui/sheet'
import { stormEvents, scanProperties, buildZipStorm } from '@/lib/mockData'
import { scanLocation, buildingToProperty } from '@/lib/api'
import { cn } from '@/lib/utils'

// Color palette for distinct roof overlays
const SEGMENT_COLORS = [
  { fill: 'rgba(251, 191, 36, 0.25)', stroke: 'rgba(251, 191, 36, 0.85)' },
  { fill: 'rgba(56, 189, 248, 0.25)', stroke: 'rgba(56, 189, 248, 0.85)' },
  { fill: 'rgba(167, 139, 250, 0.25)', stroke: 'rgba(167, 139, 250, 0.85)' },
  { fill: 'rgba(52, 211, 153, 0.25)', stroke: 'rgba(52, 211, 153, 0.85)' },
  { fill: 'rgba(251, 113, 133, 0.25)', stroke: 'rgba(251, 113, 133, 0.85)' },
  { fill: 'rgba(251, 146, 60, 0.25)',  stroke: 'rgba(251, 146, 60, 0.85)' },
]

// Renders satellite image + segment overlays inside a single SVG element.
// Both the image and the paths live in the same 0-1 coordinate space,
// so there is zero alignment drift from CSS object-fit / preserveAspectRatio.
function RoofOverlay({ src, segments = [], className = '', large = false }) {
  if (!src) return null

  // Thumbnail: just show the image, segments are too small to see
  if (!large) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <img src={src} alt="satellite" className="w-full h-full object-cover" />
      </div>
    )
  }

  // Detail view: render image + paths inside one SVG so coordinates match exactly
  return (
    <svg
      viewBox="0 0 1 1"
      className={className}
      style={{ aspectRatio: '1 / 1', display: 'block', width: '100%' }}
    >
      <image href={src} x="0" y="0" width="1" height="1" preserveAspectRatio="none" />
      {segments.map((seg, i) =>
        seg.path ? (
          <path
            key={i}
            d={seg.path}
            fill={SEGMENT_COLORS[i % SEGMENT_COLORS.length].fill}
            stroke={SEGMENT_COLORS[i % SEGMENT_COLORS.length].stroke}
            strokeWidth="0.002"
            strokeLinejoin="round"
          />
        ) : null
      )}
    </svg>
  )
}

const SCAN_STAGES = [
  { label: 'Locating buildings', duration: 4000 },
  { label: 'Pulling satellite imagery', duration: 6000 },
  { label: 'Analyzing rooftops', duration: 8000 },
  { label: 'Scoring conditions', duration: 2000 },
]

function ScoreBar({ score }) {
  const badgeVariant =
    score >= 80 ? 'red' : score >= 60 ? 'orange' : score >= 40 ? 'yellow' : 'green'
  const barColor =
    score >= 80 ? 'bg-red-500' : score >= 60 ? 'bg-orange-500' : score >= 40 ? 'bg-yellow-500' : 'bg-green-500'

  return (
    <div className="flex items-center gap-2 min-w-[100px]">
      <Badge variant={badgeVariant} className="font-['IBM_Plex_Mono'] tabular-nums w-10 justify-center">
        {score}
      </Badge>
      <div className="flex-1 h-1 rounded-full bg-secondary">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  )
}

function ClaimBadge({ rec }) {
  if (rec === 'strong')
    return (
      <Badge variant="strong" className="gap-1">
        <CheckCircle className="h-3 w-3" weight="fill" />
        Damaged
      </Badge>
    )
  if (rec === 'possible')
    return (
      <Badge variant="possible" className="gap-1">
        <Warning className="h-3 w-3" weight="fill" />
        Fair
      </Badge>
    )
  return (
    <Badge variant="unlikely" className="gap-1">
      <CheckCircle className="h-3 w-3" weight="fill" />
      Good
    </Badge>
  )
}

function LoadingScreen({ locationName }) {
  const [stageIdx, setStageIdx] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const total = SCAN_STAGES.reduce((s, st) => s + st.duration, 0)
    const intervals = []

    SCAN_STAGES.forEach((stage, idx) => {
      const delay = SCAN_STAGES.slice(0, idx).reduce((s, st) => s + st.duration, 0)
      intervals.push(setTimeout(() => setStageIdx(idx), delay))
    })

    // Progress ticks — but never reaches 100% (actual completion drives that)
    let elapsed = 0
    const tick = setInterval(() => {
      elapsed += 100
      setProgress(Math.min(92, (elapsed / total) * 100))
    }, 100)

    return () => {
      intervals.forEach(clearTimeout)
      clearInterval(tick)
    }
  }, [])

  return (
    <div className="flex h-full items-center justify-center bg-background">
      <div className="w-72 space-y-5">
        <div className="space-y-1">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono']">
            Scanning
          </p>
          <p className="text-base font-medium text-foreground">{locationName}</p>
        </div>
        <Progress value={progress} />
        <div className="space-y-2">
          {SCAN_STAGES.map((stage, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded text-[10px] font-['IBM_Plex_Mono'] font-medium",
                i < stageIdx ? 'text-foreground' : i === stageIdx ? 'text-foreground animate-pulse' : 'text-muted-foreground/30'
              )}>
                {i < stageIdx ? '✓' : i === stageIdx ? '●' : '○'}
              </span>
              <span className={cn(
                'text-xs',
                i <= stageIdx ? 'text-foreground' : 'text-muted-foreground/40'
              )}>
                {stage.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PropertyRow({ prop, isAdded, onAdd, onClick }) {
  return (
    <tr
      onClick={onClick}
      className="border-b border-border cursor-pointer hover:bg-accent/30 transition-colors group"
    >
      <td className="py-2.5 pl-4 pr-2">
        {prop.roofImage ? (
          <RoofOverlay
            src={prop.roofImage}
            segments={prop.segments}
            className="h-9 w-14 rounded border border-border group-hover:border-zinc-500 transition-colors"
          />
        ) : (
          <div className="h-9 w-14 rounded bg-secondary border border-border flex items-center justify-center">
            <span className="text-[9px] text-muted-foreground">N/A</span>
          </div>
        )}
      </td>
      <td className="px-3 py-2.5">
        <p className="text-sm font-medium text-foreground">{prop.address}</p>
        <p className="text-[11px] text-muted-foreground font-['IBM_Plex_Mono']">
          {prop.lat?.toFixed(4)}, {prop.lng?.toFixed(4)}
        </p>
      </td>
      <td className="px-3 py-2.5">
        <ScoreBar score={prop.damageScore} />
      </td>
      <td className="px-3 py-2.5 max-w-[220px]">
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{prop.aiSummary}</p>
      </td>
      <td className="px-3 py-2.5">
        <ClaimBadge rec={prop.claimRec} />
      </td>
      <td className="py-2.5 pr-4 pl-2" onClick={(e) => e.stopPropagation()}>
        <Button
          size="sm"
          variant={isAdded ? 'secondary' : 'outline'}
          onClick={onAdd}
          className={cn(
            'h-7 text-xs gap-1.5 transition-all',
            isAdded && 'text-green-400 border-green-500/30 bg-green-500/5',
          )}
        >
          {isAdded ? (
            <>
              <Check className="h-3 w-3" weight="bold" />
              Added
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" weight="bold" />
              Route
            </>
          )}
        </Button>
      </td>
    </tr>
  )
}

export default function ScanResults({ routeItems, setRouteItems, territory = [], addZip, scanData, setScanData }) {
  const { stormId } = useParams()
  const navigate = useNavigate()
  const { state: routerState } = useLocation()

  const isLiveScan = stormId === 'live'
  const liveLocation = routerState?.location || ''

  // For legacy mock storm scans
  const isZipScan = !isLiveScan && stormId?.startsWith('zip-')
  const zip = isZipScan ? stormId.replace('zip-', '') : null
  const storm = isZipScan
    ? { ...buildZipStorm(zip), ...(routerState || {}) }
    : (!isLiveScan ? (stormEvents.find((s) => s.id === stormId) || stormEvents[0]) : null)

  const [loading, setLoading] = useState(true)
  const [properties, setProperties] = useState([])
  const [scanMeta, setScanMeta] = useState(null)
  const [scanError, setScanError] = useState(null)
  const [minScore, setMinScore] = useState([0])
  const [sortBy, setSortBy] = useState('score')
  const [selectedProp, setSelectedProp] = useState(null)

  // Live scan: call the backend
  useEffect(() => {
    if (!isLiveScan) return
    if (!liveLocation) {
      setScanError('No location provided')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setScanError(null)

    scanLocation(liveLocation, { limit: 3 })
      .then((data) => {
        if (cancelled) return
        if (!data.success) {
          setScanError(data.error || 'Scan failed')
          setLoading(false)
          return
        }
        setScanMeta(data)
        const props = (data.buildings || []).map(buildingToProperty)
        setProperties(props)
        if (setScanData) setScanData(data)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setScanError(err.message)
        setLoading(false)
      })

    return () => { cancelled = true }
  }, [isLiveScan, liveLocation])

  // Mock scan for legacy storm events
  useEffect(() => {
    if (isLiveScan) return
    setLoading(true)
    const t = setTimeout(() => {
      setProperties(scanProperties)
      setLoading(false)
    }, 4200)
    return () => clearTimeout(t)
  }, [stormId, isLiveScan])

  const addToRoute = useCallback((prop) => {
    setRouteItems((prev) => {
      const exists = prev.find((p) => p.id === prop.id)
      if (exists) return prev.filter((p) => p.id !== prop.id)
      return [...prev, prop]
    })
  }, [setRouteItems])

  const filtered = properties
    .filter((p) => p.damageScore >= minScore[0])
    .sort((a, b) => {
      if (sortBy === 'score') return b.damageScore - a.damageScore
      if (sortBy === 'address') return a.address.localeCompare(b.address)
      if (sortBy === 'condition') {
        const order = { strong: 0, possible: 1, unlikely: 2 }
        return (order[a.claimRec] ?? 1) - (order[b.claimRec] ?? 1)
      }
      return 0
    })

  const isAdded = (prop) => routeItems.some((r) => r.id === prop.id)

  const displayName = isLiveScan ? liveLocation : `${storm?.city}, ${storm?.state}`

  return (
    <div className="flex h-full flex-col bg-background">
      {loading && <LoadingScreen locationName={displayName} />}

      {!loading && scanError && (
        <div className="flex h-full items-center justify-center">
          <div className="text-center space-y-3">
            <p className="text-sm text-red-400">{scanError}</p>
            <Button variant="outline" onClick={() => navigate('/settings')}>
              Try Again
            </Button>
          </div>
        </div>
      )}

      {!loading && !scanError && (
        <>
          {/* Summary Bar */}
          <div className="shrink-0 border-b border-border bg-card/90 backdrop-blur-sm px-5 py-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate('/')}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" weight="bold" />
                  Dashboard
                </button>
                <div className="h-4 w-px bg-border" />
                <div className="flex items-center gap-2.5">
                  <p className="text-sm font-medium text-foreground">{displayName}</p>
                  {scanMeta && (
                    <>
                      <Badge variant="secondary" className="font-['IBM_Plex_Mono']">
                        {scanMeta.buildings_found} buildings
                      </Badge>
                      <Badge variant="secondary" className="font-['IBM_Plex_Mono']">
                        {scanMeta.buildings_analyzed} analyzed
                      </Badge>
                    </>
                  )}
                  {!isLiveScan && storm && (
                    <>
                      <Badge variant="orange" className="font-['IBM_Plex_Mono'] tabular-nums">
                        {storm.hailSize}&quot;
                      </Badge>
                      <Badge variant="secondary" className="font-['IBM_Plex_Mono']">
                        {storm.propertiesAffected?.toLocaleString()} props
                      </Badge>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-muted-foreground font-['IBM_Plex_Mono']">
                  {filtered.length} results
                </span>
                {routeItems.length > 0 && (
                  <Button size="sm" onClick={() => navigate('/route')} className="gap-2 h-7 text-xs">
                    <Path className="h-3.5 w-3.5" weight="bold" />
                    Route
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-foreground/20 text-[10px] font-medium font-['IBM_Plex_Mono']">
                      {routeItems.length}
                    </span>
                  </Button>
                )}
              </div>
            </div>

            {/* Condition summary for live scans */}
            {scanMeta?.condition_summary && (
              <div className="flex gap-3 mt-2">
                {Object.entries(scanMeta.condition_summary).map(([cond, count]) => (
                  <span key={cond} className="text-[11px] text-muted-foreground">
                    <span className={cn(
                      'font-medium font-[\'IBM_Plex_Mono\']',
                      cond === 'good' && 'text-green-400',
                      cond === 'fair' && 'text-yellow-400',
                      cond === 'poor' && 'text-orange-400',
                      cond === 'damaged' && 'text-red-400',
                    )}>{count}</span> {cond}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex flex-1 overflow-hidden">
            {/* Filter Panel */}
            <div className="w-48 shrink-0 border-r border-border bg-card overflow-y-auto p-4 space-y-5">
              <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono']">
                <Funnel className="h-3.5 w-3.5" weight="fill" />
                Filters
              </div>

              <div className="space-y-3">
                <label className="text-xs font-medium text-foreground">Min Score</label>
                <div className="px-1">
                  <Slider min={0} max={100} step={5} value={minScore} onValueChange={setMinScore} />
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground font-['IBM_Plex_Mono']">
                  <span>0</span>
                  <span className="text-foreground font-medium">{minScore[0]}+</span>
                  <span>100</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground">Sort By</label>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectItem value="score">Damage Score</SelectItem>
                  <SelectItem value="condition">Condition</SelectItem>
                  <SelectItem value="address">Address</SelectItem>
                </Select>
              </div>
            </div>

            {/* Results Table */}
            <div className="flex-1 overflow-auto">
              <table className="w-full min-w-[780px]">
                <thead className="sticky top-0 z-10 bg-card border-b border-border">
                  <tr>
                    {['Roof', 'Address', 'Score', 'Analysis', 'Condition', 'Action'].map((h) => (
                      <th key={h} className="py-2.5 px-3 text-left text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono'] first:pl-4 last:pr-4">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((prop) => (
                    <PropertyRow
                      key={prop.id}
                      prop={prop}
                      isAdded={isAdded(prop)}
                      onAdd={() => addToRoute(prop)}
                      onClick={() => setSelectedProp(prop)}
                    />
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-sm text-muted-foreground">
                        {properties.length === 0 ? 'No buildings found in this area.' : 'No results match the current filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detail Panel */}
          <Sheet open={!!selectedProp} onClose={() => setSelectedProp(null)}>
            {selectedProp && (
              <>
                <SheetHeader>
                  <div className="flex items-start justify-between pr-8">
                    <div>
                      <SheetTitle>{selectedProp.address}</SheetTitle>
                      <p className="text-[11px] text-muted-foreground font-['IBM_Plex_Mono'] mt-1">
                        {selectedProp.lat?.toFixed(5)}, {selectedProp.lng?.toFixed(5)}
                      </p>
                    </div>
                    <ScoreBar score={selectedProp.damageScore} />
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <ClaimBadge rec={selectedProp.claimRec} />
                    <Badge variant="secondary">{selectedProp.claimType}</Badge>
                    {selectedProp.roofsDetected > 0 && (
                      <Badge variant="secondary" className="font-['IBM_Plex_Mono']">
                        {selectedProp.roofsDetected} roofs
                      </Badge>
                    )}
                  </div>
                </SheetHeader>

                <SheetContent>
                  {selectedProp.fullImage && (
                    <div className="relative w-full">
                      <RoofOverlay
                        src={selectedProp.fullImage}
                        segments={selectedProp.segments}
                        className="w-full"
                        large
                      />
                      <div className="absolute top-2 left-2 rounded bg-black/70 px-2 py-0.5">
                        <span className="text-[10px] text-zinc-400 font-['IBM_Plex_Mono'] uppercase tracking-widest">Satellite</span>
                      </div>
                      {selectedProp.segments?.length > 0 && (
                        <div className="absolute top-2 right-2 rounded bg-amber-500/80 px-2 py-0.5">
                          <span className="text-[10px] text-black font-['IBM_Plex_Mono'] uppercase tracking-widest font-medium">
                            {selectedProp.segments.length} roof{selectedProp.segments.length !== 1 ? 's' : ''} outlined
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-5 space-y-5">
                    <div>
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono'] mb-2">
                        Analysis
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">{selectedProp.aiSummary}</p>
                    </div>

                    {selectedProp.damages?.length > 0 && (
                      <div>
                        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono'] mb-3">
                          Damage Indicators
                        </p>
                        <ul className="space-y-2">
                          {selectedProp.damages.map((dmg, i) => (
                            <li key={i} className="flex items-start gap-2.5 text-sm">
                              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-zinc-800 text-[10px] font-medium text-zinc-400 font-['IBM_Plex_Mono']">
                                {i + 1}
                              </span>
                              <span className="text-foreground leading-relaxed">{dmg}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedProp.stormCorrelation && (
                      <div className="rounded border border-zinc-700/50 bg-zinc-900/60 p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" weight="fill" />
                          <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-widest font-['IBM_Plex_Mono']">
                            Overall Assessment
                          </p>
                        </div>
                        <p className="text-sm text-foreground leading-relaxed">
                          {selectedProp.stormCorrelation}
                        </p>
                      </div>
                    )}

                    <Button
                      className="w-full"
                      variant={isAdded(selectedProp) ? 'secondary' : 'default'}
                      onClick={() => addToRoute(selectedProp)}
                    >
                      {isAdded(selectedProp) ? (
                        <>
                          <Check className="h-4 w-4" weight="bold" />
                          Remove from Route
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" weight="bold" />
                          Add to Route
                        </>
                      )}
                    </Button>
                  </div>
                </SheetContent>
              </>
            )}
          </Sheet>
        </>
      )}
    </div>
  )
}

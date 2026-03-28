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
import { cn } from '@/lib/utils'

const SCAN_STAGES = [
  { label: 'Fetching properties', duration: 900 },
  { label: 'Pulling imagery', duration: 1100 },
  { label: 'Analyzing rooftops', duration: 1400 },
  { label: 'Scoring damage', duration: 800 },
]

function ScoreBar({ score }) {
  const badgeVariant =
    score >= 80 ? 'red' : score >= 60 ? 'orange' : score >= 40 ? 'yellow' : 'green'
  const barColor =
    score >= 80 ? 'bg-red-500' : score >= 60 ? 'bg-orange-500' : score >= 40 ? 'bg-yellow-500' : 'bg-green-500'

  return (
    <div className="flex items-center gap-2 min-w-[100px]">
      <Badge variant={badgeVariant} className="font-mono tabular-nums w-10 justify-center">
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
      <Badge variant="strong" className="gap-1 font-mono">
        <CheckCircle className="h-3 w-3" weight="fill" />
        Strong
      </Badge>
    )
  if (rec === 'possible')
    return (
      <Badge variant="possible" className="gap-1 font-mono">
        <Warning className="h-3 w-3" weight="fill" />
        Possible
      </Badge>
    )
  return (
    <Badge variant="unlikely" className="gap-1 font-mono">
      <XCircle className="h-3 w-3" weight="fill" />
      Unlikely
    </Badge>
  )
}

function LoadingScreen({ stormName }) {
  const [stageIdx, setStageIdx] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let elapsed = 0
    const total = SCAN_STAGES.reduce((s, st) => s + st.duration, 0)
    const intervals = []

    SCAN_STAGES.forEach((stage, idx) => {
      const delay = SCAN_STAGES.slice(0, idx).reduce((s, st) => s + st.duration, 0)
      intervals.push(setTimeout(() => setStageIdx(idx), delay))
    })

    const tick = setInterval(() => {
      elapsed += 50
      setProgress(Math.min(98, (elapsed / total) * 100))
    }, 50)

    return () => {
      intervals.forEach(clearTimeout)
      clearInterval(tick)
    }
  }, [])

  return (
    <div className="flex h-full items-center justify-center bg-background">
      <div className="w-72 space-y-5">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono">
            Scanning
          </p>
          <p className="text-base font-semibold text-foreground">{stormName}</p>
        </div>
        <Progress value={progress} />
        <div className="space-y-2">
          {SCAN_STAGES.map((stage, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded text-[10px] font-mono font-bold',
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
        <img
          src={prop.roofImage}
          alt="roof"
          className="h-9 w-14 rounded object-cover border border-border group-hover:border-zinc-500 transition-colors"
        />
      </td>
      <td className="px-3 py-2.5">
        <p className="text-sm font-medium text-foreground">{prop.address}</p>
        <p className="text-[11px] text-muted-foreground font-mono">{prop.city}, {prop.state} {prop.zip}</p>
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
              Add
            </>
          )}
        </Button>
      </td>
    </tr>
  )
}

function SkeletonRow() {
  return (
    <tr className="border-b border-border">
      <td className="py-2.5 pl-4 pr-2"><Skeleton className="h-9 w-14 rounded" /></td>
      <td className="px-3 py-2.5"><Skeleton className="h-4 w-36 mb-1" /><Skeleton className="h-3 w-20" /></td>
      <td className="px-3 py-2.5"><Skeleton className="h-5 w-24 rounded" /></td>
      <td className="px-3 py-2.5"><Skeleton className="h-3 w-48" /></td>
      <td className="px-3 py-2.5"><Skeleton className="h-5 w-20 rounded" /></td>
      <td className="py-2.5 pr-4 pl-2"><Skeleton className="h-7 w-16 rounded" /></td>
    </tr>
  )
}

export default function ScanResults({ routeItems, setRouteItems, territory = [], addZip }) {
  const { stormId } = useParams()
  const navigate = useNavigate()
  const { state: routerState } = useLocation()
  const isZipScan = stormId?.startsWith('zip-')
  const zip = isZipScan ? stormId.replace('zip-', '') : null
  const storm = isZipScan
    ? { ...buildZipStorm(zip), ...(routerState || {}) }
    : stormEvents.find((s) => s.id === stormId) || stormEvents[0]

  const [loading, setLoading] = useState(true)
  const [properties, setProperties] = useState([])
  const [minScore, setMinScore] = useState([0])
  const [claimTypes, setClaimTypes] = useState({ hail: true, wind: true, combo: true })
  const [sortBy, setSortBy] = useState('score')
  const [selectedProp, setSelectedProp] = useState(null)

  useEffect(() => {
    setLoading(true)
    setProperties([])
    const total = SCAN_STAGES.reduce((s, st) => s + st.duration, 0) + 200
    const t = setTimeout(() => {
      setProperties(scanProperties)
      setLoading(false)
    }, total)
    return () => clearTimeout(t)
  }, [stormId])

  const toggleClaim = useCallback((type) => {
    setClaimTypes((prev) => ({ ...prev, [type]: !prev[type] }))
  }, [])

  const addToRoute = useCallback((prop) => {
    setRouteItems((prev) => {
      const exists = prev.find((p) => p.id === prop.id)
      if (exists) return prev.filter((p) => p.id !== prop.id)
      return [...prev, prop]
    })
  }, [setRouteItems])

  const filtered = properties
    .filter((p) => p.damageScore >= minScore[0])
    .filter((p) => {
      const t = p.claimType.toLowerCase()
      if (t.includes('hail') && t.includes('wind')) return claimTypes.combo
      if (t.includes('hail')) return claimTypes.hail
      if (t.includes('wind')) return claimTypes.wind
      return true
    })
    .sort((a, b) => {
      if (sortBy === 'score') return b.damageScore - a.damageScore
      if (sortBy === 'address') return a.address.localeCompare(b.address)
      if (sortBy === 'claim') {
        const order = { strong: 0, possible: 1, unlikely: 2 }
        return order[a.claimRec] - order[b.claimRec]
      }
      return 0
    })

  const isAdded = (prop) => routeItems.some((r) => r.id === prop.id)

  return (
    <div className="flex h-full flex-col bg-background">
      {loading && <LoadingScreen stormName={`${storm?.city}, ${storm?.state}`} />}

      {!loading && (
        <>
          {/* Sticky Storm Summary Bar */}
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
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {storm?.city}, {storm?.state} <span className="font-mono text-muted-foreground">{storm?.zip}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      {new Date(storm?.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                  <Badge variant="orange" className="font-mono tabular-nums">
                    {storm?.hailSize}&quot;
                  </Badge>
                  <Badge variant="secondary" className="font-mono">
                    {storm?.propertiesAffected?.toLocaleString()} props
                  </Badge>
                  <Badge variant="secondary" className="font-mono">
                    {storm?.radius}mi
                  </Badge>
                  {(() => {
                    const isSaved = territory.some((t) => t.zip === storm?.zip)
                    return (
                      <button
                        onClick={() => {
                          if (!isSaved && addZip && storm?.zip) {
                            addZip({
                              zip: storm.zip,
                              city: storm.city,
                              state: storm.state,
                              lat: storm.lat,
                              lng: storm.lng,
                            })
                          }
                        }}
                        disabled={isSaved}
                        className={`flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-mono transition-colors ${
                          isSaved
                            ? 'border-green-500/30 bg-green-500/10 text-green-400 cursor-default'
                            : 'border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground cursor-pointer'
                        }`}
                      >
                        <BookmarkSimple className="h-3 w-3" weight={isSaved ? 'fill' : 'regular'} />
                        {isSaved ? 'Saved to territory' : 'Save to territory'}
                      </button>
                    )
                  })()}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-muted-foreground font-mono">
                  {filtered.length} results
                </span>
                {routeItems.length > 0 && (
                  <Button size="sm" onClick={() => navigate('/route')} className="gap-2 h-7 text-xs">
                    <Path className="h-3.5 w-3.5" weight="bold" />
                    Route
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-foreground/20 text-[10px] font-bold font-mono">
                      {routeItems.length}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex flex-1 overflow-hidden">
            {/* Filter Panel */}
            <div className="w-52 shrink-0 border-r border-border bg-card overflow-y-auto p-4 space-y-5">
              <div className="flex items-center gap-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono">
                <Funnel className="h-3.5 w-3.5" weight="fill" />
                Filters
              </div>

              <div className="space-y-3">
                <label className="text-xs font-medium text-foreground">Min Score</label>
                <div className="px-1">
                  <Slider min={0} max={100} step={5} value={minScore} onValueChange={setMinScore} />
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>0</span>
                  <span className="text-foreground font-semibold">{minScore[0]}+</span>
                  <span>100</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground">Claim Type</label>
                {[
                  { key: 'hail', label: 'Hail' },
                  { key: 'wind', label: 'Wind' },
                  { key: 'combo', label: 'Hail + Wind' },
                ].map(({ key, label }) => (
                  <div key={key} className="flex items-center gap-2">
                    <Checkbox id={key} checked={claimTypes[key]} onCheckedChange={() => toggleClaim(key)} />
                    <label htmlFor={key} className="text-xs text-muted-foreground cursor-pointer">{label}</label>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground">Sort By</label>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectItem value="score">Damage Score</SelectItem>
                  <SelectItem value="claim">Claim Strength</SelectItem>
                  <SelectItem value="address">Address</SelectItem>
                </Select>
              </div>
            </div>

            {/* Results Table */}
            <div className="flex-1 overflow-auto">
              <table className="w-full min-w-[780px]">
                <thead className="sticky top-0 z-10 bg-card border-b border-border">
                  <tr>
                    {['Roof', 'Address', 'Score', 'AI Summary', 'Recommendation', 'Action'].map((h) => (
                      <th key={h} className="py-2.5 px-3 text-left text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono first:pl-4 last:pr-4">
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
                        No properties match the current filters.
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
                      <p className="text-[11px] text-muted-foreground font-mono mt-1">
                        {selectedProp.city}, {selectedProp.state} {selectedProp.zip}
                      </p>
                    </div>
                    <ScoreBar score={selectedProp.damageScore} />
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <ClaimBadge rec={selectedProp.claimRec} />
                    <Badge variant="secondary" className="font-mono">{selectedProp.claimType}</Badge>
                  </div>
                </SheetHeader>

                <SheetContent>
                  <div className="relative w-full">
                    <img
                      src={selectedProp.fullImage}
                      alt="Full roof view"
                      className="w-full object-cover"
                      style={{ maxHeight: 260 }}
                    />
                    <div className="absolute top-2 left-2 rounded bg-black/70 px-2 py-0.5">
                      <span className="text-[10px] text-zinc-400 font-mono uppercase tracking-widest">Aerial</span>
                    </div>
                  </div>

                  <div className="p-5 space-y-5">
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono mb-2">
                        Analysis
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">{selectedProp.aiSummary}</p>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono mb-3">
                        Identified Damage
                      </p>
                      <ul className="space-y-2">
                        {selectedProp.damages.map((dmg, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-sm">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-zinc-800 text-[10px] font-bold text-zinc-400 font-mono">
                              {i + 1}
                            </span>
                            <span className="text-foreground leading-relaxed">{dmg}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded border border-zinc-700/50 bg-zinc-900/60 p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" weight="fill" />
                        <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest font-mono">
                          Storm Correlation
                        </p>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">
                        {selectedProp.stormCorrelation}
                      </p>
                    </div>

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

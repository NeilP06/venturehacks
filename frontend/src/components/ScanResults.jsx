import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Filter, Route, ChevronDown, ChevronUp, AlertTriangle, CheckCircle, XCircle, ShieldCheck, Plus, Check } from 'lucide-react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { Progress } from './ui/progress'
import { Skeleton } from './ui/skeleton'
import { Slider } from './ui/slider'
import { Checkbox } from './ui/checkbox'
import { Select, SelectItem } from './ui/select'
import { Sheet, SheetHeader, SheetTitle, SheetContent } from './ui/sheet'
import { stormEvents, scanProperties } from '@/lib/mockData'
import { cn } from '@/lib/utils'

const SCAN_STAGES = [
  { label: 'Fetching properties', duration: 900 },
  { label: 'Pulling imagery', duration: 1100 },
  { label: 'Analyzing rooftops', duration: 1400 },
  { label: 'Scoring damage', duration: 800 },
]

function ScoreBar({ score }) {
  const color =
    score >= 80 ? 'bg-red-500' : score >= 60 ? 'bg-orange-500' : score >= 40 ? 'bg-yellow-500' : 'bg-green-500'
  const textColor =
    score >= 80 ? 'text-red-400' : score >= 60 ? 'text-orange-400' : score >= 40 ? 'text-yellow-400' : 'text-green-400'
  const badgeVariant =
    score >= 80 ? 'red' : score >= 60 ? 'orange' : score >= 40 ? 'yellow' : 'green'

  return (
    <div className="flex items-center gap-2 min-w-[100px]">
      <Badge variant={badgeVariant} className="font-mono tabular-nums w-10 justify-center">
        {score}
      </Badge>
      <div className="flex-1 h-1.5 rounded-full bg-secondary">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  )
}

function ClaimBadge({ rec }) {
  if (rec === 'strong')
    return (
      <Badge variant="strong" className="gap-1">
        <CheckCircle className="h-3 w-3" />
        Strong Claim
      </Badge>
    )
  if (rec === 'possible')
    return (
      <Badge variant="possible" className="gap-1">
        <AlertTriangle className="h-3 w-3" />
        Possible Claim
      </Badge>
    )
  return (
    <Badge variant="unlikely" className="gap-1">
      <XCircle className="h-3 w-3" />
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
      <div className="w-80 text-center space-y-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 mx-auto">
          <ShieldCheck className="h-8 w-8 text-primary animate-pulse" />
        </div>
        <div>
          <p className="text-base font-semibold text-foreground">Scanning {stormName}</p>
          <p className="text-sm text-muted-foreground mt-1">{SCAN_STAGES[stageIdx]?.label}...</p>
        </div>
        <Progress value={progress} />
        <div className="flex justify-between text-[11px] text-muted-foreground">
          {SCAN_STAGES.map((stage, i) => (
            <span key={i} className={i <= stageIdx ? 'text-primary' : ''}>
              {i < stageIdx ? '✓ ' : i === stageIdx ? '● ' : '○ '}
              {stage.label.split(' ')[0]}
            </span>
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
      <td className="py-3 pl-4 pr-2">
        <img
          src={prop.roofImage}
          alt="roof"
          className="h-10 w-16 rounded-md object-cover border border-border group-hover:border-primary/30 transition-colors"
        />
      </td>
      <td className="px-3 py-3">
        <p className="text-sm font-medium text-foreground">{prop.address}</p>
        <p className="text-xs text-muted-foreground">{prop.city}, {prop.state} {prop.zip}</p>
      </td>
      <td className="px-3 py-3">
        <ScoreBar score={prop.damageScore} />
      </td>
      <td className="px-3 py-3 max-w-[240px]">
        <p className="text-xs text-muted-foreground line-clamp-2">{prop.aiSummary}</p>
      </td>
      <td className="px-3 py-3">
        <ClaimBadge rec={prop.claimRec} />
      </td>
      <td className="py-3 pr-4 pl-2" onClick={(e) => e.stopPropagation()}>
        <Button
          size="sm"
          variant={isAdded ? 'secondary' : 'outline'}
          onClick={onAdd}
          className={cn(
            'h-8 text-xs gap-1.5 transition-all',
            isAdded && 'text-green-400 border-green-500/30 bg-green-500/5',
          )}
        >
          {isAdded ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Added
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Add to Route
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
      <td className="py-3 pl-4 pr-2"><Skeleton className="h-10 w-16 rounded-md" /></td>
      <td className="px-3 py-3"><Skeleton className="h-4 w-40 mb-1" /><Skeleton className="h-3 w-24" /></td>
      <td className="px-3 py-3"><Skeleton className="h-5 w-24 rounded-md" /></td>
      <td className="px-3 py-3"><Skeleton className="h-3 w-52" /></td>
      <td className="px-3 py-3"><Skeleton className="h-5 w-24 rounded-md" /></td>
      <td className="py-3 pr-4 pl-2"><Skeleton className="h-8 w-24 rounded-md" /></td>
    </tr>
  )
}

export default function ScanResults({ routeItems, setRouteItems }) {
  const { stormId } = useParams()
  const navigate = useNavigate()
  const storm = stormEvents.find((s) => s.id === stormId) || stormEvents[0]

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
          <div className="shrink-0 border-b border-border bg-card/90 backdrop-blur-sm px-5 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate('/')}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Dashboard
                </button>
                <div className="h-4 w-px bg-border" />
                <div className="flex items-center gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {storm?.city}, {storm?.state} {storm?.zip}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(storm?.date).toLocaleDateString('en-US', {
                        month: 'short', day: 'numeric', year: 'numeric',
                      })}
                    </p>
                  </div>
                  <Badge variant="orange" className="text-sm px-2.5 py-1 font-mono">
                    {storm?.hailSize}&quot; hail
                  </Badge>
                  <Badge variant="secondary">
                    {storm?.propertiesAffected?.toLocaleString()} properties
                  </Badge>
                  <Badge variant="secondary">
                    {storm?.radius} mi radius
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {filtered.length} result{filtered.length !== 1 ? 's' : ''}
                </span>
                {routeItems.length > 0 && (
                  <Button size="sm" onClick={() => navigate('/route')} className="gap-2">
                    <Route className="h-3.5 w-3.5" />
                    View Route
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">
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
            <div className="w-56 shrink-0 border-r border-border bg-card overflow-y-auto p-4 space-y-6">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <Filter className="h-3.5 w-3.5" />
                Filters
              </div>

              {/* Damage Score Slider */}
              <div className="space-y-3">
                <label className="text-xs font-medium text-foreground">
                  Min Damage Score
                </label>
                <div className="px-1">
                  <Slider
                    min={0}
                    max={100}
                    step={5}
                    value={minScore}
                    onValueChange={setMinScore}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>0</span>
                  <span className="font-medium text-foreground">{minScore[0]}+</span>
                  <span>100</span>
                </div>
              </div>

              {/* Claim Type */}
              <div className="space-y-2.5">
                <label className="text-xs font-medium text-foreground">Claim Type</label>
                {[
                  { key: 'hail', label: 'Hail Only' },
                  { key: 'wind', label: 'Wind Only' },
                  { key: 'combo', label: 'Hail + Wind' },
                ].map(({ key, label }) => (
                  <div key={key} className="flex items-center gap-2">
                    <Checkbox
                      id={key}
                      checked={claimTypes[key]}
                      onCheckedChange={() => toggleClaim(key)}
                    />
                    <label htmlFor={key} className="text-xs text-muted-foreground cursor-pointer">
                      {label}
                    </label>
                  </div>
                ))}
              </div>

              {/* Sort Order */}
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
              <table className="w-full min-w-[800px]">
                <thead className="sticky top-0 z-10 bg-card border-b border-border">
                  <tr>
                    <th className="py-3 pl-4 pr-2 text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider w-20">
                      Roof
                    </th>
                    <th className="px-3 py-3 text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                      Address
                    </th>
                    <th className="px-3 py-3 text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider w-36">
                      Damage Score
                    </th>
                    <th className="px-3 py-3 text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider max-w-[240px]">
                      AI Summary
                    </th>
                    <th className="px-3 py-3 text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider w-36">
                      Recommendation
                    </th>
                    <th className="py-3 pr-4 pl-2 text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider w-28">
                      Action
                    </th>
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
                  <div className="flex items-center justify-between pr-8">
                    <div>
                      <SheetTitle>{selectedProp.address}</SheetTitle>
                      <p className="text-xs text-muted-foreground mt-1">
                        {selectedProp.city}, {selectedProp.state} {selectedProp.zip}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <ScoreBar score={selectedProp.damageScore} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <ClaimBadge rec={selectedProp.claimRec} />
                    <Badge variant="secondary">{selectedProp.claimType}</Badge>
                  </div>
                </SheetHeader>

                <SheetContent>
                  {/* Full Roof Image */}
                  <div className="relative w-full">
                    <img
                      src={selectedProp.fullImage}
                      alt="Full roof view"
                      className="w-full object-cover"
                      style={{ maxHeight: 280 }}
                    />
                    <div className="absolute top-2 left-2 rounded-md bg-black/60 px-2 py-1">
                      <span className="text-[10px] text-white font-medium">Aerial Roof Image</span>
                    </div>
                  </div>

                  <div className="p-5 space-y-6">
                    {/* AI Summary */}
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                        AI Analysis
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">{selectedProp.aiSummary}</p>
                    </div>

                    {/* Damage Issues */}
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                        Identified Damage
                      </p>
                      <ul className="space-y-2">
                        {selectedProp.damages.map((dmg, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-sm">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-[10px] font-bold text-red-400">
                              {i + 1}
                            </span>
                            <span className="text-foreground">{dmg}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Storm Correlation */}
                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        <p className="text-xs font-semibold text-primary uppercase tracking-wider">
                          Storm Correlation Analysis
                        </p>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">
                        {selectedProp.stormCorrelation}
                      </p>
                    </div>

                    {/* Add to Route CTA */}
                    <Button
                      className="w-full"
                      variant={isAdded(selectedProp) ? 'secondary' : 'default'}
                      onClick={() => addToRoute(selectedProp)}
                    >
                      {isAdded(selectedProp) ? (
                        <>
                          <Check className="h-4 w-4" />
                          Remove from Route
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" />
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

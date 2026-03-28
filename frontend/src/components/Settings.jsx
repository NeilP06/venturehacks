import { useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Plus, X, MapTrifold, SpinnerGap, Check } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { lookupZip } from '@/lib/useTerritory'
import { buildMockStormCard } from '@/lib/mockData'
import { cn } from '@/lib/utils'

function ZipTag({ entry, onRemove }) {
  return (
    <div className="flex items-center justify-between rounded border border-border bg-card p-3 group">
      <div className="flex items-center gap-3">
        <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" weight="fill" />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground font-mono">{entry.zip}</span>
            <span className="text-xs text-muted-foreground">
              {entry.city}, {entry.state}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground font-mono">Monitoring</span>
        </div>
      </div>
      <button
        onClick={() => onRemove(entry.zip)}
        className="opacity-0 group-hover:opacity-100 transition-opacity flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export default function Settings({ territory, addZip, removeZip, addCustomEvent }) {
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [lookup, setLookup] = useState(null)
  const [looking, setLooking] = useState(false)
  const [error, setError] = useState('')
  const debounceRef = useRef(null)

  const handleChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 5)
    setInput(val)
    setLookup(null)
    setError('')

    if (val.length === 5) {
      setLooking(true)
      clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(async () => {
        const data = await lookupZip(val)
        setLooking(false)
        if (data) {
          setLookup(data)
        } else {
          setError('Zip code not found.')
        }
      }, 300)
    } else {
      setLooking(false)
    }
  }

  const handleAdd = useCallback(async () => {
    if (!input || input.length !== 5) return
    if (territory.find((t) => t.zip === input)) {
      setError('Already in territory.')
      return
    }

    let entry = lookup
    if (!entry) {
      setLooking(true)
      entry = await lookupZip(input)
      setLooking(false)
    }

    if (!entry) {
      setError('Zip code not found.')
      return
    }

    addZip(entry)
    const mockCard = buildMockStormCard(entry)
    addCustomEvent(mockCard)
    setInput('')
    setLookup(null)
    setError('')
    navigate(`/scan/zip-${entry.zip}`, { state: entry })
  }, [input, lookup, territory, addZip, addCustomEvent, navigate])

  const handleKey = (e) => {
    if (e.key === 'Enter') handleAdd()
  }

  const handleSave = useCallback(() => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }, [])

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-xl px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono mb-1">Configuration</p>
          <h1 className="text-xl font-semibold text-foreground">Territory Manager</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Zip codes Chasr monitors for new storm activity.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          {[
            { label: 'Monitored', value: territory.length },
            { label: 'States covered', value: [...new Set(territory.map(t => t.state))].length || 0 },
            { label: 'Est. properties', value: `~${(territory.length * 1200).toLocaleString()}` },
          ].map(({ label, value }) => (
            <div key={label} className="rounded border border-border bg-card p-3 text-center">
              <p className="text-xl font-bold text-foreground font-mono">{value}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">{label}</p>
            </div>
          ))}
        </div>

        {/* Add Zip */}
        <div className="rounded border border-border bg-card p-4 mb-4">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono mb-3">
            Add Zip Code
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              {looking ? (
                <SpinnerGap className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground animate-spin" />
              ) : (
                <MapPin className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" weight="fill" />
              )}
              <input
                type="text"
                value={input}
                onChange={handleChange}
                onKeyDown={handleKey}
                placeholder="Enter zip code (e.g. 75034)"
                maxLength={5}
                className={cn(
                  'w-full rounded border bg-input py-2 pl-9 pr-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring font-mono',
                  error ? 'border-red-500/50' : 'border-border',
                )}
              />
            </div>
            <Button
              onClick={handleAdd}
              disabled={input.length !== 5 || looking || !!error}
              className="gap-1.5 h-9"
            >
              <Plus className="h-4 w-4" weight="bold" />
              Add
            </Button>
          </div>

          {/* Lookup feedback */}
          <div className="mt-2 h-4">
            {lookup && !error && (
              <p className="text-xs text-foreground/70 font-mono">
                → {lookup.city}, {lookup.state} &nbsp;
                <span className="text-muted-foreground">({lookup.lat.toFixed(4)}, {lookup.lng.toFixed(4)})</span>
              </p>
            )}
            {error && <p className="text-xs text-red-400 font-mono">{error}</p>}
          </div>
        </div>

        {/* Zip List */}
        <div className="space-y-1.5 mb-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest font-mono">
              Territory — {territory.length} zip codes
            </p>
          </div>
          {territory.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded border border-dashed border-border py-12 text-center">
              <MapTrifold className="h-8 w-8 text-muted-foreground/20" weight="fill" />
              <div>
                <p className="text-sm font-medium text-foreground">No territory defined</p>
                <p className="text-xs text-muted-foreground mt-1">Add zip codes to receive storm alerts.</p>
              </div>
            </div>
          ) : (
            territory.map((entry) => (
              <ZipTag key={entry.zip} entry={entry} onRemove={removeZip} />
            ))
          )}
        </div>

        {/* Save confirmation */}
        <div className="flex items-center justify-between rounded border border-border bg-card p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Territory saved automatically</p>
            <p className="text-xs text-muted-foreground mt-0.5 font-mono">
              Changes persist in local storage · {territory.length} zip code{territory.length !== 1 ? 's' : ''} monitored
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-green-400 font-mono">
            <Check className="h-3.5 w-3.5" weight="bold" />
            Synced
          </div>
        </div>
      </div>
    </div>
  )
}

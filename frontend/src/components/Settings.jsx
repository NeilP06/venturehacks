import { useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Plus, X, MapTrifold, SpinnerGap, Check, MagnifyingGlass } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { lookupZip } from '@/lib/useTerritory'
import { scanLocation } from '@/lib/api'
import { cn } from '@/lib/utils'

function ZipTag({ entry, onRemove }) {
  return (
    <div className="flex items-center justify-between rounded border border-border bg-card p-3 group">
      <div className="flex items-center gap-3">
        <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" weight="fill" />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground font-['IBM_Plex_Mono']">{entry.zip}</span>
            <span className="text-xs text-muted-foreground">
              {entry.city}, {entry.state}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground font-['IBM_Plex_Mono']">Monitoring</span>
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

export default function Settings({ territory, addZip, removeZip, addCustomEvent, setScanData }) {
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')

  const handleScan = useCallback(async () => {
    if (!input.trim()) return
    setError('')
    setScanning(true)

    try {
      // If it looks like a zip code, also save to territory
      const isZip = /^\d{5}$/.test(input.trim())
      if (isZip) {
        const zipData = await lookupZip(input.trim())
        if (zipData && !territory.find((t) => t.zip === zipData.zip)) {
          addZip(zipData)
        }
      }

      // Navigate to scan page immediately — it will call the API
      if (setScanData) setScanData(null)
      navigate('/scan/live', { state: { location: input.trim() } })
    } catch (e) {
      setError(e.message || 'Scan failed')
      setScanning(false)
    }
  }, [input, territory, addZip, navigate, setScanData])

  const handleKey = (e) => {
    if (e.key === 'Enter') handleScan()
  }

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-xl px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono'] mb-1">Scan & Monitor</p>
          <h1 className="text-xl font-medium text-foreground">Territory</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Enter a location to scan for roof damage, or manage your monitored areas.
          </p>
        </div>

        {/* Scan Input */}
        <div className="rounded border border-border bg-card p-4 mb-6">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono'] mb-3">
            Scan Location
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              {scanning ? (
                <SpinnerGap className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground animate-spin" />
              ) : (
                <MagnifyingGlass className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              )}
              <input
                type="text"
                value={input}
                onChange={(e) => { setInput(e.target.value); setError('') }}
                onKeyDown={handleKey}
                placeholder="Zip code, street address, or city..."
                disabled={scanning}
                className={cn(
                  'w-full rounded border bg-input py-2.5 pl-9 pr-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring',
                  error ? 'border-red-500/50' : 'border-border',
                )}
              />
            </div>
            <Button
              onClick={handleScan}
              disabled={!input.trim() || scanning}
              className="gap-1.5 h-10 px-5"
            >
              <MagnifyingGlass className="h-4 w-4" weight="bold" />
              Scan
            </Button>
          </div>
          {error && <p className="text-xs text-red-400 font-['IBM_Plex_Mono'] mt-2">{error}</p>}
          <p className="text-[11px] text-muted-foreground mt-2">
            Examples: <span className="text-foreground/60">75034</span>, <span className="text-foreground/60">Oakland, Pittsburgh</span>, <span className="text-foreground/60">Katy, Texas</span>
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          {[
            { label: 'Monitored', value: territory.length },
            { label: 'States', value: [...new Set(territory.map(t => t.state))].length || 0 },
            { label: 'Est. properties', value: `~${(territory.length * 1200).toLocaleString()}` },
          ].map(({ label, value }) => (
            <div key={label} className="rounded border border-border bg-card p-3 text-center">
              <p className="text-xl font-medium text-foreground font-['IBM_Plex_Mono']">{value}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        {/* Zip List */}
        <div className="space-y-1.5 mb-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest font-['IBM_Plex_Mono']">
              Saved Locations — {territory.length}
            </p>
          </div>
          {territory.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded border border-dashed border-border py-12 text-center">
              <MapTrifold className="h-8 w-8 text-muted-foreground/20" weight="fill" />
              <div>
                <p className="text-sm font-medium text-foreground">No locations saved</p>
                <p className="text-xs text-muted-foreground mt-1">Scan a location to start monitoring.</p>
              </div>
            </div>
          ) : (
            territory.map((entry) => (
              <ZipTag key={entry.zip} entry={entry} onRemove={removeZip} />
            ))
          )}
        </div>

        {/* Sync status */}
        <div className="flex items-center justify-between rounded border border-border bg-card p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Saved automatically</p>
            <p className="text-xs text-muted-foreground mt-0.5 font-['IBM_Plex_Mono']">
              Local storage · {territory.length} location{territory.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-green-400 font-['IBM_Plex_Mono']">
            <Check className="h-3.5 w-3.5" weight="bold" />
            Synced
          </div>
        </div>
      </div>
    </div>
  )
}

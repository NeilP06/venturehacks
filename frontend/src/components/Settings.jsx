import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, X, SpinnerGap, Check, MagnifyingGlass, MapTrifold } from '@phosphor-icons/react'
import { Button } from './ui/button'
import { lookupZip } from '@/lib/useTerritory'
import { cn } from '@/lib/utils'

function ZipTag({ entry, onRemove }) {
  return (
    <div className="flex items-center justify-between rounded border border-border bg-card px-3 py-2.5 group">
      <div className="flex items-center gap-2.5">
        <MapPin className="h-3 w-3 text-muted-foreground shrink-0" weight="fill" />
        <span className="text-sm text-foreground">{entry.city}, {entry.state}</span>
        <span className="text-xs text-muted-foreground font-['IBM_Plex_Mono']">{entry.zip}</span>
      </div>
      <button
        onClick={() => onRemove(entry.zip)}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-400"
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
      const isZip = /^\d{5}$/.test(input.trim())
      if (isZip) {
        const zipData = await lookupZip(input.trim())
        if (zipData && !territory.find((t) => t.zip === zipData.zip)) {
          addZip(zipData)
        }
      }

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
      <div className="mx-auto max-w-lg px-6 py-10">
        <h1 className="text-lg font-medium text-foreground mb-1">Territory</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Scan a location for roof damage or manage monitored areas.
        </p>

        {/* Scan */}
        <div className="mb-8">
          <label className="text-xs text-muted-foreground mb-2 block">Scan location</label>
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
                placeholder="Zip code, address, or city..."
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
              className="h-10 px-5"
            >
              Scan
            </Button>
          </div>
          {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
          <p className="text-[11px] text-muted-foreground/60 mt-2">
            e.g. 75034, Oakland Pittsburgh, Katy Texas
          </p>
        </div>

        {/* Saved locations */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs text-muted-foreground">Saved locations</label>
            <span className="text-xs text-muted-foreground font-['IBM_Plex_Mono']">{territory.length}</span>
          </div>

          {territory.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded border border-dashed border-border py-10 text-center">
              <MapTrifold className="h-6 w-6 text-muted-foreground/20" />
              <p className="text-sm text-muted-foreground">No locations saved yet</p>
            </div>
          ) : (
            <div className="space-y-1">
              {territory.map((entry) => (
                <ZipTag key={entry.zip} entry={entry} onRemove={removeZip} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

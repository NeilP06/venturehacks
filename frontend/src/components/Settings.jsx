import { useState, useCallback } from 'react'
import { MapPin, Plus, X, Save, Map } from 'lucide-react'
import { Button } from './ui/button'
import { Badge } from './ui/badge'
import { myZipCodes } from '@/lib/mockData'
import { cn } from '@/lib/utils'

const ZIP_INFO = {
  '75034': { city: 'Frisco', state: 'TX', recent: 2 },
  '75023': { city: 'Plano', state: 'TX', recent: 1 },
  '75078': { city: 'Prosper', state: 'TX', recent: 1 },
  '75056': { city: 'The Colony', state: 'TX', recent: 0 },
  '75013': { city: 'Allen', state: 'TX', recent: 0 },
  '75009': { city: 'Celina', state: 'TX', recent: 0 },
  '75070': { city: 'McKinney', state: 'TX', recent: 0 },
  '75068': { city: 'Little Elm', state: 'TX', recent: 0 },
  '75025': { city: 'Plano', state: 'TX', recent: 0 },
  '76040': { city: 'Euless', state: 'TX', recent: 0 },
}

function ZipTag({ zip, info, onRemove }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-card p-3.5 group">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10">
          <MapPin className="h-4 w-4 text-primary" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground font-mono">{zip}</span>
            {info && (
              <span className="text-xs text-muted-foreground">
                {info.city}, {info.state}
              </span>
            )}
          </div>
          {info?.recent > 0 && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse" />
              <span className="text-[11px] text-orange-400">
                {info.recent} recent storm{info.recent > 1 ? 's' : ''} detected
              </span>
            </div>
          )}
          {!info?.recent && (
            <span className="text-[11px] text-muted-foreground">Monitoring — no recent storms</span>
          )}
        </div>
      </div>
      <button
        onClick={() => onRemove(zip)}
        className="opacity-0 group-hover:opacity-100 transition-opacity flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export default function Settings() {
  const [zips, setZips] = useState(myZipCodes)
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const addZip = useCallback(() => {
    const zip = input.trim()
    if (!zip) return
    if (!/^\d{5}$/.test(zip)) {
      setError('Please enter a valid 5-digit zip code.')
      return
    }
    if (zips.includes(zip)) {
      setError('This zip code is already in your territory.')
      return
    }
    setZips((prev) => [...prev, zip])
    setInput('')
    setError('')
    setSaved(false)
  }, [input, zips])

  const removeZip = useCallback((zip) => {
    setZips((prev) => prev.filter((z) => z !== zip))
    setSaved(false)
  }, [])

  const handleSave = useCallback(() => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }, [])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') addZip()
  }

  const recentCount = zips.filter((z) => (ZIP_INFO[z]?.recent || 0) > 0).length

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-2xl px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Map className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Territory Manager</h1>
              <p className="text-sm text-muted-foreground">
                Manage the zip codes StormSight monitors for you.
              </p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: 'Monitored Zip Codes', value: zips.length, color: 'text-foreground' },
            { label: 'Active Storm Areas', value: recentCount, color: 'text-orange-400' },
            { label: 'Total Properties Covered', value: `~${(zips.length * 1200).toLocaleString()}`, color: 'text-foreground' },
          ].map(({ label, value, color }) => (
            <div key={label} className="rounded-lg border border-border bg-card p-4 text-center">
              <p className={cn('text-2xl font-bold', color)}>{value}</p>
              <p className="text-[11px] text-muted-foreground mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Add Zip */}
        <div className="rounded-lg border border-border bg-card p-4 mb-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Add Zip Code
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={input}
                onChange={(e) => { setInput(e.target.value.replace(/\D/g, '').slice(0, 5)); setError('') }}
                onKeyDown={handleKeyDown}
                placeholder="Enter zip code (e.g. 75034)"
                maxLength={5}
                className="w-full rounded-md border border-border bg-input py-2.5 pl-9 pr-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono"
              />
            </div>
            <Button onClick={addZip} disabled={input.length !== 5} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
          {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
          {input.length === 5 && ZIP_INFO[input] && (
            <p className="text-xs text-primary mt-2">
              Found: {ZIP_INFO[input].city}, {ZIP_INFO[input].state}
            </p>
          )}
        </div>

        {/* Zip List */}
        <div className="space-y-2 mb-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Your Territory ({zips.length} zip codes)
            </p>
          </div>
          {zips.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border py-12 text-center">
              <MapPin className="h-10 w-10 text-muted-foreground/30" />
              <div>
                <p className="text-sm font-medium text-foreground">No territory defined</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Add zip codes above to start receiving storm alerts.
                </p>
              </div>
            </div>
          ) : (
            zips.map((zip) => (
              <ZipTag
                key={zip}
                zip={zip}
                info={ZIP_INFO[zip]}
                onRemove={removeZip}
              />
            ))
          )}
        </div>

        {/* Save */}
        <div className="flex items-center justify-between rounded-lg border border-border bg-card/50 p-4">
          <div>
            <p className="text-sm font-medium text-foreground">Save Territory</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              The notification system will monitor these {zips.length} zip codes.
            </p>
          </div>
          <Button
            onClick={handleSave}
            variant={saved ? 'secondary' : 'default'}
            className={cn('gap-2 min-w-[100px]', saved && 'text-green-400')}
          >
            {saved ? (
              <>
                <span className="text-green-400">✓</span>
                Saved
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}

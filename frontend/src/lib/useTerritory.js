import { useState } from 'react'

const STORAGE_KEY = 'vantage_territory'

const DEFAULTS = [
  { zip: '75034', city: 'Frisco', state: 'TX', lat: 33.1507, lng: -96.8236 },
  { zip: '75023', city: 'Plano', state: 'TX', lat: 33.0198, lng: -96.6989 },
  { zip: '75078', city: 'Prosper', state: 'TX', lat: 33.2362, lng: -96.8005 },
  { zip: '75056', city: 'The Colony', state: 'TX', lat: 33.0898, lng: -96.8892 },
]

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {}
  return DEFAULTS
}

function save(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {}
}

export function useTerritory() {
  const [territory, setTerritoryState] = useState(load)

  const setTerritory = (next) => {
    setTerritoryState((current) => {
      const value = typeof next === 'function' ? next(current) : next
      save(value)
      return value
    })
  }

  const addZip = (entry) => {
    setTerritoryState((current) => {
      if (current.find((t) => t.zip === entry.zip)) return current
      const next = [...current, entry]
      save(next)
      return next
    })
  }

  const removeZip = (zip) => {
    setTerritoryState((current) => {
      const next = current.filter((t) => t.zip !== zip)
      save(next)
      return next
    })
  }

  return { territory, addZip, removeZip }
}

// Real zip lookup via zippopotam.us — free, no API key
export async function lookupZip(zip) {
  try {
    const res = await fetch(`https://api.zippopotam.us/us/${zip}`)
    if (!res.ok) return null
    const data = await res.json()
    const place = data.places?.[0]
    if (!place) return null
    return {
      zip,
      city: place['place name'],
      state: place['state abbreviation'],
      lat: parseFloat(place.latitude),
      lng: parseFloat(place.longitude),
    }
  } catch {
    return null
  }
}

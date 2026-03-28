/**
 * Opens Google Maps in a new tab (or the native app on mobile) with all
 * route stops pre-loaded in driving mode.
 *
 * Google Maps hard limit: 10 stops per route (1 origin + 8 waypoints + 1 destination).
 * Stops beyond 10 are silently trimmed.
 *
 * Each stop must have { lat, lng } fields.
 */
export function openInGoogleMaps(stops) {
  if (!stops || stops.length < 2) {
    alert('Add at least 2 properties to your route before opening Google Maps.')
    return
  }

  const trimmed = stops.length > 10 ? stops.slice(0, 10) : stops

  const origin = `${trimmed[0].lat},${trimmed[0].lng}`
  const destination = `${trimmed[trimmed.length - 1].lat},${trimmed[trimmed.length - 1].lng}`

  const waypoints = trimmed
    .slice(1, -1)
    .map((s) => `${s.lat},${s.lng}`)
    .join('|')

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: 'driving',
    ...(waypoints ? { waypoints } : {}),
  })

  window.open(`https://www.google.com/maps/dir/?${params.toString()}`, '_blank')
}

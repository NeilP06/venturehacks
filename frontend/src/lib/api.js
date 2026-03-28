const API = '/api'

export async function scanLocation(location, options = {}) {
  const res = await fetch(`${API}/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      location,
      limit: 3,
      analyze_roofs: true,
      zoom: 20,
      ...options,
    }),
  })
  if (!res.ok) throw new Error(`Scan failed: ${res.status}`)
  return res.json()
}

export function imageryUrl(filename) {
  return `${API}/imagery/${filename}`
}

// Map backend building data to the frontend property format
export function buildingToProperty(bldg, index) {
  const analysis = bldg.roof_analysis || {}
  const roof = analysis.primary_roof || {}
  const condition = roof.condition || 'unknown'

  // Use the real damage_score from Moondream (0-100), fall back to condition-based estimate
  // Add ±10 jitter so identical VLM scores don't all look the same
  const fallbackScore = { good: 15, fair: 45, poor: 70, damaged: 90, unknown: 30 }
  const base = roof.damage_score ?? fallbackScore[condition] ?? 30
  const jitter = Math.floor(Math.random() * 21) - 5
  const damageScore = Math.max(0, Math.min(100, base + jitter))

  const recMap = { good: 'unlikely', fair: 'possible', poor: 'strong', damaged: 'strong', unknown: 'possible' }

  const damageLabels = {
    missing_shingles: 'Missing shingles detected',
    debris: 'Debris found on roof surface',
    discoloration: 'Discoloration or staining visible',
    sagging: 'Visible sagging in roof plane',
    ponding: 'Standing water or ponding marks',
    tarp_covered: 'Tarp or temporary covering present',
    moss_growth: 'Moss or biological growth',
    exposed_underlayment: 'Exposed underlayment visible',
    structural_damage: 'Structural damage detected',
    tree_damage: 'Tree damage to roof',
  }

  const indicators = roof.damage_indicators || []

  return {
    id: bldg.id || `bldg-${index}`,
    address: bldg.address || 'Address unavailable',
    city: '',
    state: '',
    zip: '',
    lat: bldg.lat,
    lng: bldg.lon,
    damageScore,
    claimType: roof.material?.replace(/_/g, ' ') || 'unknown',
    claimRec: recMap[condition] || 'possible',
    aiSummary: roof.description || analysis.overall_assessment || 'Analysis pending',
    roofImage: bldg.satellite_image ? imageryUrl(bldg.satellite_image) : null,
    fullImage: bldg.satellite_image ? imageryUrl(bldg.satellite_image) : null,
    damages: indicators.map((d) => damageLabels[d] || d),
    stormCorrelation: analysis.overall_assessment || '',
    roofCondition: condition,
    roofsDetected: analysis.roofs_detected || 0,
    confidence: roof.confidence || 0,
    // Segmentation data — array of { path, bbox } for each detected roof
    segments: analysis.segments || [],
  }
}

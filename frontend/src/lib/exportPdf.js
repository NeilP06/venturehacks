import { jsPDF } from 'jspdf'

const DARK = [10, 10, 12]
const MID = [28, 28, 32]
const BORDER = [45, 45, 52]
const MUTED = [110, 110, 120]
const WHITE = [230, 230, 232]
const ORANGE = [249, 115, 22]
const GREEN = [34, 197, 94]
const YELLOW = [234, 179, 8]
const RED = [239, 68, 68]

function scoreColor(score) {
  if (score >= 80) return RED
  if (score >= 60) return ORANGE
  if (score >= 40) return YELLOW
  return GREEN
}

function claimLabel(rec) {
  if (rec === 'strong') return 'Strong Claim'
  if (rec === 'possible') return 'Possible Claim'
  return 'Unlikely'
}

function claimColor(rec) {
  if (rec === 'strong') return GREEN
  if (rec === 'possible') return YELLOW
  return RED
}

export function exportRoutePdf(stops) {
  if (!stops || stops.length === 0) return

  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const margin = 40
  const contentW = W - margin * 2

  // ── Cover header ────────────────────────────────────────────────────────────
  doc.setFillColor(...DARK)
  doc.rect(0, 0, W, H, 'F')

  // Top bar
  doc.setFillColor(...MID)
  doc.rect(0, 0, W, 56, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...WHITE)
  doc.text('VANTAGE', margin, 34)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text('ROOFING INTELLIGENCE PLATFORM', margin, 46)

  // Report title block
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor(...WHITE)
  doc.text('Route Report', margin, 110)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  doc.text(
    `${stops.length} stop${stops.length !== 1 ? 's' : ''}  ·  Generated ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`,
    margin,
    126,
  )

  // Divider
  doc.setDrawColor(...BORDER)
  doc.setLineWidth(0.5)
  doc.line(margin, 140, W - margin, 140)

  let y = 160

  stops.forEach((stop, idx) => {
    const stopH = stop.damages?.length ? 200 + stop.damages.length * 14 : 180

    // New page if needed
    if (y + stopH > H - 40 && idx > 0) {
      doc.addPage()
      doc.setFillColor(...DARK)
      doc.rect(0, 0, W, H, 'F')
      y = 40
    }

    // Stop card background
    doc.setFillColor(...MID)
    doc.roundedRect(margin, y, contentW, stopH, 4, 4, 'F')
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.5)
    doc.roundedRect(margin, y, contentW, stopH, 4, 4, 'S')

    // Stop number circle
    const sc = scoreColor(stop.damageScore)
    doc.setFillColor(...sc)
    doc.circle(margin + 22, y + 22, 14, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(255, 255, 255)
    doc.text(String(idx + 1), margin + 22, y + 26, { align: 'center' })

    // Address
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...WHITE)
    doc.text(stop.address, margin + 44, y + 18)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(`${stop.city}, ${stop.state} ${stop.zip}`, margin + 44, y + 30)

    // Score badge
    const scoreX = W - margin - 60
    doc.setFillColor(...sc)
    doc.roundedRect(scoreX, y + 10, 52, 22, 3, 3, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(255, 255, 255)
    doc.text(String(stop.damageScore), scoreX + 26, y + 25, { align: 'center' })

    // Claim badge
    const cc = claimColor(stop.claimRec)
    const claimLabel_ = claimLabel(stop.claimRec)
    doc.setFillColor(cc[0], cc[1], cc[2], 0.15)
    doc.setDrawColor(...cc)
    doc.setLineWidth(0.5)
    doc.roundedRect(scoreX - 90, y + 10, 82, 22, 3, 3, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...cc)
    doc.text(claimLabel_, scoreX - 49, y + 25, { align: 'center' })

    // Divider inside card
    doc.setDrawColor(...BORDER)
    doc.line(margin + 12, y + 44, W - margin - 12, y + 44)

    let cy = y + 58

    // AI Summary
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...MUTED)
    doc.text('AI ANALYSIS', margin + 12, cy)
    cy += 12

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...WHITE)
    const summaryLines = doc.splitTextToSize(stop.aiSummary || '', contentW - 24)
    doc.text(summaryLines, margin + 12, cy)
    cy += summaryLines.length * 11 + 10

    // Damage list
    if (stop.damages?.length) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7)
      doc.setTextColor(...MUTED)
      doc.text('IDENTIFIED DAMAGE', margin + 12, cy)
      cy += 12

      stop.damages.forEach((dmg, i) => {
        doc.setFillColor(...sc)
        doc.circle(margin + 17, cy - 2, 3, 'F')
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(...WHITE)
        const dmgLines = doc.splitTextToSize(dmg, contentW - 36)
        doc.text(dmgLines, margin + 24, cy)
        cy += dmgLines.length * 11
      })
      cy += 4
    }

    // Storm correlation
    if (stop.stormCorrelation) {
      doc.setFillColor(30, 30, 35)
      doc.roundedRect(margin + 8, cy, contentW - 16, 30, 2, 2, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7)
      doc.setTextColor(...MUTED)
      doc.text('STORM CORRELATION', margin + 14, cy + 10)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(180, 180, 190)
      const corrLines = doc.splitTextToSize(stop.stormCorrelation, contentW - 28)
      doc.text(corrLines.slice(0, 2), margin + 14, cy + 20)
    }

    y += stopH + 16
  })

  // Footer on last page
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...MUTED)
  doc.text('Generated by VANTAGE — Roofing Intelligence Platform', W / 2, H - 20, { align: 'center' })

  doc.save(`vantage-route-${new Date().toISOString().slice(0, 10)}.pdf`)
}

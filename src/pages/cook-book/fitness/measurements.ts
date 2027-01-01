import type { Check } from './model'

export const primaryMeasurements = [
  'Waist', 'Hips', 'Chest', 'Biceps', 'Thigh', 'Calf', 'Forearm', 'Shoulders',
]

export const moreMeasurements = [
  'Abdomen', 'Neck', 'Underbust', 'High hips', 'Wrist', 'Ankle', 'Knee', 'Relaxed arm',
  'Biceps left', 'Biceps right', 'Relaxed arm (L)', 'Relaxed arm (R)',
  ...['Forearm', 'Wrist', 'Thigh', 'Knee', 'Calf', 'Ankle']
    .flatMap(name => [name + ' left', name + ' right']),
]

export const circumferences = [...primaryMeasurements, ...moreMeasurements]

export function measurementName(name: string) {
  const clean = name.trim()
  return circumferences.find(n => n.toLowerCase() === clean.toLowerCase()) ?? clean
}

export function readings(c: Check) {
  const values = new Map<string, string>()
  if (+c.waist > 0) values.set('Waist', c.waist)
  for (const m of c.measurements) {
    if (+m.cm > 0 && m.name.trim()) values.set(measurementName(m.name), m.cm)
  }
  return values
}

export function setReading(c: Check, name: string, cm: string): Check {
  const existing = c.measurements.find(m => measurementName(m.name) === name)
  // Older check-ins store waist directly. Preserve that storage and existing measurement IDs.
  if (name === 'Waist' && c.waist && !existing) return { ...c, waist: cm }
  const measurements = existing
    ? c.measurements.flatMap(m => m.id !== existing.id ? [m] : cm ? [{ ...m, cm }] : [])
    : cm ? [...c.measurements, { id: crypto.randomUUID(), name, cm }] : c.measurements
  return { ...c, measurements, waist: name === 'Waist' && !cm ? '' : c.waist }
}

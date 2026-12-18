import assert from 'node:assert/strict'
import { computeSlotGrid } from './availability'
import { DEFAULT_WEEKLY_HOURS_FOR_TESTS as HOURS } from './slot-grid.fixtures'
import { parisWallTimeToUtc } from './timezone'

const now = parisWallTimeToUtc('2027-01-04', '07:00') // lundi
const base = { weeklyHours: HOURS, bufferMinutes: 0, closures: new Set<string>(), existingAppointments: [], now, stepMinutes: 60 }

// 1 h, journée vide : heures pleines matin + après-midi, pause déjeuner exclue
{
  const [day] = computeSlotGrid({ ...base, dates: ['2027-01-04'], durationMinutes: 60 })
  const labels = day.slots.map((s) => s.startAt.toISOString().slice(11, 16))
  assert.equal(day.closed, false)
  assert.equal(day.slots.length, 4 + 4, 'matin 8-12 (4) + après-midi 13:30-17:30 (4)')
  assert.ok(day.slots.every((s) => s.free))
  assert.equal(labels[0], '07:00') // 08:00 Paris = 07:00 UTC en hiver
}

// Un RDV 14h-17h rend 13:30 / 14:30 / 15:30 / 16:30 pris, le matin reste libre
{
  const existing = [{ startAt: parisWallTimeToUtc('2027-01-04', '14:00'), endAt: parisWallTimeToUtc('2027-01-04', '17:00') }]
  const [day] = computeSlotGrid({ ...base, existingAppointments: existing, dates: ['2027-01-04'], durationMinutes: 60 })
  assert.deepEqual(day.slots.map((s) => s.free), [true, true, true, true, false, false, false, false])
}

// La durée compte : 3 h à 10h déborde sur 12h, donc 10h et 11h n'existent pas ; 9h est libre
{
  const [day] = computeSlotGrid({ ...base, dates: ['2027-01-04'], durationMinutes: 180 })
  assert.equal(day.slots.filter((s) => s.startAt.getTime() < parisWallTimeToUtc('2027-01-04', '12:00').getTime()).length, 2)
}

// Samedi fermé, congés fermés
{
  const days = computeSlotGrid({ ...base, closures: new Set(['2027-01-05']), dates: ['2027-01-05', '2027-01-09'], durationMinutes: 60 })
  assert.deepEqual(days.map((d) => d.closed), [true, true])
}

// Le passé n'est jamais libre
{
  const late = parisWallTimeToUtc('2027-01-04', '10:30')
  const [day] = computeSlotGrid({ ...base, now: late, dates: ['2027-01-04'], durationMinutes: 60 })
  assert.deepEqual(day.slots.slice(0, 4).map((s) => s.free), [false, false, false, true])
}

console.log('slot-grid: OK')

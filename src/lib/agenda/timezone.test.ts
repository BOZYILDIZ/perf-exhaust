/**
 * Tests déterministes de parisTimeHHMM (Agenda V2) — aucun accès réseau/DB.
 * Format strict "HH:MM" exigé par <input type="time"> — voir QuickAppointmentModal.tsx.
 *
 *   npx tsx src/lib/agenda/timezone.test.ts
 */
import { parisTimeHHMM } from './timezone'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++
    console.log(`PASS — ${name}`)
  } else {
    failed++
    console.log(`FAIL — ${name}${detail ? ' :: ' + detail : ''}`)
  }
}

check('14h00 UTC en été (UTC+2) → "16:00" heure Paris', parisTimeHHMM(new Date('2026-07-15T14:00:00.000Z')) === '16:00')
check('14h00 UTC en hiver (UTC+1) → "15:00" heure Paris', parisTimeHHMM(new Date('2026-01-15T14:00:00.000Z')) === '15:00')
check('minuit Paris exact → "00:00", jamais "24:00"', parisTimeHHMM(new Date('2026-01-14T23:00:00.000Z')) === '00:00')
check('heure à un chiffre → toujours 2 chiffres ("09:05", jamais "9:5")', parisTimeHHMM(new Date('2026-01-15T08:05:00.000Z')) === '09:05')

console.log(`\n=== ${passed}/${passed + failed} tests réussis ===`)
if (failed > 0) process.exit(1)

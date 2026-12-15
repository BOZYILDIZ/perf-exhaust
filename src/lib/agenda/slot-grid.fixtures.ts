import type { WeeklyHours } from './types'

const open = { enabled: true, morningStart: '08:00', morningEnd: '12:00', afternoonStart: '13:30', afternoonEnd: '18:00' }
const closed = { enabled: false, morningStart: '', morningEnd: '', afternoonStart: '', afternoonEnd: '' }

/** Mêmes horaires que DEFAULT_WEEKLY_HOURS (settings.ts), recopiés ici car settings.ts est 'server-only'. */
export const DEFAULT_WEEKLY_HOURS_FOR_TESTS: WeeklyHours = { mon: open, tue: open, wed: open, thu: open, fri: open, sat: closed, sun: closed }

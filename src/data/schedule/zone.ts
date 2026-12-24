// Wall-clock arithmetic for Sky's canonical zone. Sky resets at midnight in Los
// Angeles, so every rule is stated in that zone and only converted for display.
// Temporal is not available in all target browsers yet, so this uses Intl.
export const SKY_ZONE = 'America/Los_Angeles'
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

/** A calendar day in the Sky zone, `YYYY-MM-DD`. Sorts chronologically as text. */
export type SkyDay = string

const wallFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SKY_ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric',
})

/** The Sky wall clock at an instant, encoded as if that wall clock were UTC. */
function wallAsUtc(epoch: number): number {
  const parts: Record<string, number> = {}
  for (const part of wallFormat.formatToParts(epoch)) if (part.type !== 'literal') parts[part.type] = Number(part.value)
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
}

/**
 * Every instant showing the given wall clock: none inside the spring-forward gap,
 * two inside the repeated autumn hour (earlier first), otherwise exactly one.
 */
export function skyInstants(day: SkyDay, minuteOfDay = 0): number[] {
  const wall = Date.parse(`${day}T00:00:00Z`) + minuteOfDay * MINUTE
  if (!Number.isFinite(wall)) throw new RangeError(`Invalid Sky day: ${day}`)
  // The zone's offset on either side of any single transition covers both readings.
  const offsets = new Set([wall - DAY, wall + DAY].map(probe => wallAsUtc(probe) - Math.floor(probe / 1000) * 1000))
  return [...offsets].map(offset => wall - offset).filter(epoch => wallAsUtc(epoch) === wall).sort((a, b) => a - b)
}

/** Midnight is never inside a Los Angeles transition, so it is always unique. */
export function startOfSkyDay(day: SkyDay): number {
  return skyInstants(day)[0]
}

export function skyDayOf(epoch: number): SkyDay {
  return new Date(wallAsUtc(epoch)).toISOString().slice(0, 10)
}

export function addDays(day: SkyDay, count: number): SkyDay {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10)
}

export function dayOfMonth(day: SkyDay): number {
  return Number(day.slice(8, 10))
}

/** ISO weekday: Monday is 1 and Sunday is 7. */
export function weekday(day: SkyDay): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7
}

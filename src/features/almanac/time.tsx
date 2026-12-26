import { useEffect, useId, useState } from 'react'
import { SKY_ZONE, skyDayOf } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import type { Locale } from '../../shared/i18n/translations'
import { text } from './copy'

/** The device clock, stepped on whole multiples. No request is made to keep time. */
export function useNow(step: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let timer = 0
    const schedule = () => { timer = window.setTimeout(() => { setNow(Date.now()); schedule() }, step - Date.now() % step) }
    // Background tabs are throttled, so catch up as soon as the page is seen again.
    const resume = () => { if (!document.hidden) setNow(Date.now()) }
    schedule()
    document.addEventListener('visibilitychange', resume)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', resume) }
  }, [step])
  return now
}

const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' } }
export function useZone(): readonly [string, (zone: string) => void] {
  return useState(deviceZone)
}
export function ZoneSelect({ zone, onChange }: { zone: string; onChange: (zone: string) => void }) {
  const { locale } = useLocale(), id = useId(), device = deviceZone()
  const zones: [string, string][] = [
    [device, text(locale, 'Giờ trên thiết bị', 'Device time')], [SKY_ZONE, text(locale, 'Giờ Sky (Los Angeles)', 'Sky time (Los Angeles)')],
    ['Asia/Ho_Chi_Minh', text(locale, 'Giờ Việt Nam', 'Vietnam time')], ['UTC', 'UTC'],
  ]
  return <div className="input-field zone-select"><label htmlFor={id}>{text(locale, 'Xem theo', 'Show times in')}</label>
    <select id={id} value={zone} onChange={event => onChange(event.target.value)}>
      {zones.filter(([value], index) => zones.findIndex(([other]) => other === value) === index).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></div>
}

export const clock = (epoch: number, zone: string, locale: Locale) => new Intl.DateTimeFormat(locale, { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(epoch)
export const moment = (epoch: number, zone: string, locale: Locale) => new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(epoch)
/** Dates as the source printed them: whole days on the Pacific calendar. */
export function skyDates(start: number, end: number | null, locale: Locale): string {
  const format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
  const first = new Date(skyDayOf(start)), last = end === null ? first : new Date(skyDayOf(end - 1))
  return first.getTime() === last.getTime() ? format.format(first) : format.formatRange(first, last)
}

/** `rough` leaves out the hours when at least two days remain. */
export function duration(ms: number, locale: Locale, rough = false): string {
  const total = Math.max(0, Math.ceil(ms / 1000)), days = Math.floor(total / 86_400), hours = Math.floor(total / 3600) % 24, minutes = Math.floor(total / 60) % 60, seconds = total % 60
  const unit = (value: number, vi: string, en: string) => `${value} ${text(locale, vi, value === 1 ? en : `${en}s`)}`
  if (days) return `${unit(days, 'ngày', 'day')}${hours && !(rough && days > 1) ? ` ${unit(hours, 'giờ', 'hour')}` : ''}`
  if (hours) return `${unit(hours, 'giờ', 'hour')}${minutes ? ` ${unit(minutes, 'phút', 'minute')}` : ''}`
  return `${minutes ? `${unit(minutes, 'phút', 'minute')} ` : ''}${unit(seconds, 'giây', 'second')}`
}
/** Seconds only matter in the last hour; longer waits update every ten seconds. */
export function Countdown({ to, prefix, rough }: { to: number; prefix: string; rough?: boolean }) {
  const { locale } = useLocale(), [step, setStep] = useState(() => to - Date.now() < 3_600_000 ? 1000 : 10_000), now = useNow(step)
  const wanted = to - now < 3_600_000 ? 1000 : 10_000
  if (wanted !== step) setStep(wanted)
  return <span className="countdown">{prefix} {duration(to - now, locale, rough)}</span>
}

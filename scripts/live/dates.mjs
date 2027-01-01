import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { lines, liveDir, readJson, save } from './files.mjs'

// Writes data/live/dates.json: the seasons, event runs and visits of catalog.json alone. The first
// page needs these dates, and the whole catalogue is seventeen times larger. sync.mjs writes it too;
// running this file alone rebuilds it from the catalogue that is already here.
export function datesOf({ source, origins, spirits, visits, runs }) {
  const visitors = new Set(visits.flatMap(visit => visit.spirits))
  return {
    source: { version: source.version, repository: source.repository },
    origins: origins.filter(({ kind }) => kind === 'season' || kind === 'event').map(({ id, kind, name, date, end }) => ({ id, kind, name, date, end })),
    spirits: spirits.filter(({ id }) => visitors.has(id)).map(({ id, name }) => ({ id, name })),
    visits, runs,
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const changed = await save(join(liveDir, 'dates.json'), lines(datesOf(await readJson(join(liveDir, 'catalog.json')))))
  process.stdout.write(changed ? 'Đã ghi dates.json\n' : 'dates.json không đổi\n')
}

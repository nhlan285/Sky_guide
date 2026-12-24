import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { isOfficialOrigin, validateIntelContent, validatePublishedIntel } from '../../src/data/intel/model.ts'
import { suggestTopic } from './sources.mjs'

export const publishedPath = resolve(import.meta.dirname, '../../src/data/intel/published.json')
/** Raw messages and rejected drafts stay private, so the inbox may not sit in any Git checkout. */
export function inboxPath(directory = process.env.SKY_INTEL_DIR ?? join(homedir(), '.sky-guide', 'intel')) {
  for (let current = resolve(directory); ; current = dirname(current)) {
    if (existsSync(join(current, '.git'))) throw new Error('SKY_INTEL_DIR must be outside every Git repository.')
    if (dirname(current) === current) return join(resolve(directory), 'inbox.json')
  }
}
const empty = { schemaVersion: 1, cursors: {}, entries: [] }
export async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')) } catch (error) { if (error.code === 'ENOENT' && fallback) return globalThis.structuredClone(fallback); throw error }
}
export const readInbox = path => readJson(path, empty)
/** Written beside the target and renamed, so an interrupted run keeps the previous file. */
export async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true })
  const temporary = `${path}.${randomUUID()}.tmp`
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n')
  await rename(temporary, path)
}
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 8)

/** Adds unseen messages as pending. A decision already taken is never reopened by collecting again. */
export function merge(inbox, items, now) {
  const known = new Map(inbox.entries.map(entry => [entry.key, entry]))
  let added = 0
  for (const item of items) {
    const entry = known.get(item.key)
    if (entry) {
      // A pending entry follows its source. A decided one is only flagged for review.
      const changed = item.text !== entry.text && !item.sourceDeleted
      known.set(item.key, { ...entry, sourceDeleted: entry.sourceDeleted || item.sourceDeleted,
        ...(changed && entry.state === 'pending' ? { text: item.text, suggestedTopic: suggestTopic(item.text) } : changed ? { sourceChanged: true } : {}) })
      continue
    }
    if (!item.text && !item.attachments) continue
    known.set(item.key, { id: hash(item.key), ...item, collectedAt: now, suggestedTopic: suggestTopic(item.text), state: 'pending', publishedId: null })
    added++
  }
  return { inbox: { ...inbox, entries: [...known.values()] }, added }
}
const pick = (inbox, id) => {
  const entry = inbox.entries.find(value => value.id === id)
  if (!entry) throw new Error(`No inbox entry ${id}.`)
  return entry
}
const checked = records => {
  const result = validatePublishedIntel(records)
  if (!result.valid) throw new Error(`Refused: ${result.errors.map(({ path, message }) => `${path.join('.')}: ${message}`).join(' ')}`)
  return result.value
}

/** `draft` is written by the reviewer. Text copied from the source message is refused. */
export function approve(inbox, published, id, draft, now) {
  const entry = pick(inbox, id)
  if (entry.state !== 'pending') throw new Error(`Entry ${id} was already ${entry.state}.`)
  const content = validateIntelContent({ origin: entry.origin, sourceUrl: entry.sourceUrl, expectedFrom: null, expectedTo: null, spiritIds: [], topic: entry.suggestedTopic, ...draft })
  if (!content.valid) throw new Error(`Refused: ${content.errors.map(({ path, message }) => `${path.join('.')}: ${message}`).join(' ')}`)
  if (content.value.origin !== entry.origin && isOfficialOrigin(content.value.origin)) throw new Error('Refused: a reviewer cannot turn community news into an official source.')
  const plain = value => value.toLowerCase().replace(/\s+/g, ' ').trim(), source = plain(entry.text)
  for (const value of [content.value.summary.en, content.value.summary.vi].map(plain)) if (value.length > 60 && source.includes(value)) throw new Error('Refused: write the summary in your own words.')
  const record = { id: `intel-${now.slice(0, 10).replaceAll('-', '')}-${entry.id}`, status: isOfficialOrigin(content.value.origin) ? 'confirmed' : 'unconfirmed',
    observedAt: entry.observedAt, approvedAt: now, officialUrl: isOfficialOrigin(content.value.origin) ? content.value.sourceUrl : null, content: content.value, history: [{ at: now, action: 'approved', note: null }] }
  const records = checked([...published.records, record])
  return { published: { ...published, records }, inbox: decide(inbox, id, { state: 'approved', publishedId: record.id }), id: record.id }
}
const decide = (inbox, id, change) => ({ ...inbox, entries: inbox.entries.map(entry => entry.id === id ? { ...entry, ...change } : entry) })
export function reject(inbox, id, reason) {
  if (pick(inbox, id).state !== 'pending') throw new Error(`Entry ${id} was already decided.`)
  if (!reason) throw new Error('A rejection needs a reason.')
  return decide(inbox, id, { state: 'rejected', reason })
}

/** Later changes keep the record and append to its public history. */
export function revise(published, id, action, { note = null, officialUrl = null, content = {} } = {}, now) {
  const record = published.records.find(value => value.id === id)
  if (!record) throw new Error(`No published record ${id}.`)
  if (record.status === 'removed') throw new Error(`${id} was removed and cannot change again.`)
  if (action !== 'confirmed' && !note) throw new Error('Explain the change with a note.')
  const change = {
    corrected: { content: { ...record.content, ...content } }, confirmed: { status: 'confirmed', officialUrl: officialUrl ?? record.officialUrl },
    debunked: { status: 'debunked', officialUrl: officialUrl ?? record.officialUrl }, removed: { status: 'removed', content: null, officialUrl: null },
  }[action]
  if (!change) throw new Error(`Unknown action ${action}.`)
  const next = { ...record, ...change, history: [...record.history, { at: now, action, note }] }
  return { ...published, records: checked(published.records.map(value => value.id === id ? next : value)) }
}

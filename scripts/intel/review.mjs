import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { parseArgs } from 'node:util'
import { intelOrigins } from '../../src/data/intel/model.ts'
import { approve, inboxPath, merge, publishedPath, readInbox, readJson, reject, revise, writeJson } from './inbox.mjs'

const usage = `pnpm intel:review <command>
  list [--all]                          Pending entries, plus published ones whose source changed
  show <inbox-id>                       Full private text of one entry
  add --text "..." [--url https://...] [--origin instagram-official]
                                        Record news by hand; origin defaults to other-community
  approve <inbox-id> --draft file.json  Publish your own wording
  reject <inbox-id> --note "..."
  correct <intel-id> --draft file.json --note "..."
  confirm <intel-id> --url <official link>
  debunk <intel-id> --note "..." [--url <official link>]
  remove <intel-id> --note "..."
Draft: { "topic", "title": {"vi","en"}, "summary": {"vi","en"}, "expectedFrom"?, "expectedTo"?, "spiritIds"? }\n`
const { values, positionals: [command, id] } = parseArgs({ allowPositionals: true, options: { all: { type: 'boolean' }, text: { type: 'string' }, url: { type: 'string' }, origin: { type: 'string' }, draft: { type: 'string' }, note: { type: 'string' } } })
const print = value => process.stdout.write(`${value}\n`)
const now = new Date().toISOString(), path = inboxPath()
const draft = async () => { if (!values.draft) throw new Error('Add --draft file.json.'); return JSON.parse(await readFile(values.draft, 'utf8')) }

async function run() {
  const inbox = await readInbox(path), published = await readJson(publishedPath)
  if (command === 'list') {
    const entries = inbox.entries.filter(({ state, sourceDeleted, sourceChanged }) => values.all || state === 'pending' || (state === 'approved' && (sourceDeleted || sourceChanged))).sort((a, b) => b.observedAt.localeCompare(a.observedAt))
    for (const entry of entries) print(`${entry.id}  ${entry.observedAt.slice(0, 16)}  ${entry.origin.padEnd(19)} ${entry.suggestedTopic.padEnd(16)} ${entry.state.padEnd(8)} ${entry.sourceDeleted ? '[deleted at source] ' : ''}${entry.sourceChanged ? '[edited at source] ' : ''}${entry.text.replace(/\s+/g, ' ').slice(0, 90)}`)
    print(`${entries.length} entries`)
  } else if (command === 'show') {
    const entry = inbox.entries.find(value => value.id === id)
    if (!entry) throw new Error(`No inbox entry ${id}.`)
    print(JSON.stringify(entry, null, 2))
  } else if (command === 'add') {
    if (!values.text) throw new Error('Add --text "...".')
    const origin = values.origin ?? 'other-community'
    if (!intelOrigins.includes(origin)) throw new Error(`Origin must be one of: ${intelOrigins.join(', ')}.`)
    const { inbox: next, added } = merge(inbox, [{ key: `manual:${now}`, origin, sourceUrl: values.url ?? null, observedAt: now, text: values.text, attachments: 0, sourceDeleted: false }], now)
    await writeJson(path, next); print(`Added ${added}: ${next.entries.at(-1).id}`)
  } else if (command === 'approve') {
    const result = approve(inbox, published, id, await draft(), now)
    // Publish first: a crash in between leaves the entry pending, and a retry is refused as a duplicate.
    await writeJson(publishedPath, result.published); await writeJson(path, result.inbox)
    print(`Published ${result.id}. Commit src/data/intel/published.json to release it.`)
  } else if (command === 'reject') { await writeJson(path, reject(inbox, id, values.note)); print(`Rejected ${id}`)
  } else if (['correct', 'confirm', 'debunk', 'remove'].includes(command)) {
    const action = { correct: 'corrected', confirm: 'confirmed', debunk: 'debunked', remove: 'removed' }[command]
    await writeJson(publishedPath, revise(published, id, action, { note: values.note, officialUrl: values.url, content: command === 'correct' ? await draft() : {} }, now))
    print(`${id}: ${action}. Commit src/data/intel/published.json to release it.`)
  } else print(usage)
}
try { await run() } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1 }

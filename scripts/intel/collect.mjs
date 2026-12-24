import process from 'node:process'
import { inboxPath, merge, readInbox, writeJson } from './inbox.mjs'
import { OFFICIAL_INSTAGRAM, collectDiscord, collectInstagram } from './sources.mjs'

// Fetches new messages into the private inbox. It never writes to the repository.
const list = value => (value ?? '').split(',').map(part => part.trim()).filter(Boolean)
const { SKY_DISCORD_BOT_TOKEN: botToken, SKY_DISCORD_CHANNEL_IDS, SKY_INSTAGRAM_USER_ID: userId, SKY_INSTAGRAM_ACCESS_TOKEN: accessToken, SKY_INSTAGRAM_ACCOUNTS } = process.env
const channelIds = list(SKY_DISCORD_CHANNEL_IDS), accounts = list(SKY_INSTAGRAM_ACCOUNTS)
const path = inboxPath()
let inbox = await readInbox(path), configured = 0
// One source failing must not lose what the other one returned.
for (const [name, ready, collect] of [
  ['Discord', botToken && channelIds.length, () => collectDiscord({ token: botToken, channelIds, cursors: inbox.cursors })],
  ['Instagram', userId && accessToken, () => collectInstagram({ userId, token: accessToken, accounts: accounts.length ? accounts : OFFICIAL_INSTAGRAM })],
]) {
  if (!ready) { process.stdout.write(`${name}: not configured, skipped\n`); continue }
  configured++
  try {
    const { items, cursors, warnings } = await collect()
    const { inbox: next, added } = merge(inbox, items, new Date().toISOString())
    inbox = { ...next, cursors: cursors ?? next.cursors }
    await writeJson(path, inbox)
    process.stdout.write(`${name}: ${items.length} read, ${added} new\n${warnings.map(warning => `  ! ${warning}\n`).join('')}`)
  } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1 }
}
if (!configured) process.stdout.write('Nothing to collect. See docs/INTEL_RUNBOOK.md for the setup.\n')
else process.stdout.write(`Inbox: ${path}\nReview with: pnpm intel:review list\n`)

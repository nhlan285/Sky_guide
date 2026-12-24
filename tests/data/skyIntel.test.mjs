import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { URL, fileURLToPath } from 'node:url'
import { intelForWindow, publishedIntel } from '../../src/data/intel/intel.ts'
import { validateIntelContent, validatePublishedIntel } from '../../src/data/intel/model.ts'
import { approve, inboxPath, merge, readInbox, reject, revise, writeJson } from '../../scripts/intel/inbox.mjs'
import { OFFICIAL_GUILD, collectDiscord, collectInstagram, readDiscordMessage, suggestTopic } from '../../scripts/intel/sources.mjs'

// Every message below is synthetic. No real post, account or token is used.
const CHANNEL = '100000000000000001', T0 = '2027-01-02T03:04:05.000Z', T1 = '2027-01-03T00:00:00.000Z', T2 = '2027-01-04T00:00:00.000Z'
const id = number => String(200000000000000000n + BigInt(number))
const followed = (number, content, extra = {}) => ({ id: id(number), timestamp: '2027-01-01T00:00:00.000000+00:00', content, flags: 2, message_reference: { guild_id: OFFICIAL_GUILD, channel_id: '300000000000000001', message_id: '400000000000000001' }, attachments: [], embeds: [], ...extra })
const respond = (body, status = 200, headers = {}) => ({ ok: status < 400, status, headers: new globalThis.Headers(headers), json: async () => body })
const draft = { topic: 'traveling-spirit', title: { vi: 'Tiêu đề thử', en: 'Synthetic title' }, summary: { vi: 'Tóm tắt thử nghiệm.', en: 'Synthetic summary.' }, expectedFrom: '2027-01-14', expectedTo: '2027-01-17' }
const empty = { schemaVersion: 1, records: [] }
const inboxWith = (...items) => merge({ schemaVersion: 1, cursors: {}, entries: [] }, items, T0).inbox
const community = { key: 'manual:1', origin: 'other-community', sourceUrl: null, observedAt: T0, text: 'Synthetic rumour about a new cape', attachments: 0, sourceDeleted: false }

test('only followed announcements from the official server count as official', () => {
  const official = readDiscordMessage(followed(1, 'Traveling Spirit arrives'), CHANNEL)
  assert.deepEqual([official.origin, official.sourceUrl], ['discord-official', `https://discord.com/channels/${OFFICIAL_GUILD}/300000000000000001/400000000000000001`])
  for (const message of [followed(2, 'x', { flags: 0 }), followed(3, 'x', { message_reference: { guild_id: '999999999999999999', channel_id: '1', message_id: '2' } }), followed(4, 'x', { message_reference: undefined })]) {
    const read = readDiscordMessage(message, CHANNEL)
    assert.deepEqual([read.origin, read.sourceUrl], ['discord-community', null])
  }
  const media = readDiscordMessage(followed(5, '', { flags: 2 | 8, attachments: [{ url: 'https://cdn.discordapp.com/private.png' }], embeds: [{ title: 'Heading', description: 'Body' }] }), CHANNEL)
  assert.deepEqual([media.text, media.attachments, media.sourceDeleted], ['Heading\nBody', 1, true])
  assert.ok(!JSON.stringify(media).includes('cdn.discordapp.com'), 'media links are not kept')
})

test('Discord collection pages back to the last cursor and warns about a missing intent', async () => {
  const calls = [], history = Array.from({ length: 150 }, (_, index) => followed(150 - index, `post ${150 - index}`))
  const fetcher = async (url, { headers }) => {
    calls.push(url); assert.equal(headers.Authorization, 'Bot synthetic-token')
    const before = new URL(url).searchParams.get('before')
    return respond(history.filter(({ id: value }) => !before || BigInt(value) < BigInt(before)).slice(0, 100))
  }
  const first = await collectDiscord({ token: 'synthetic-token', channelIds: [CHANNEL], fetcher })
  assert.deepEqual([first.items.length, first.cursors[CHANNEL], calls.length], [100, id(150), 1], 'the first run reads one page')
  const later = await collectDiscord({ token: 'synthetic-token', channelIds: [CHANNEL], cursors: { [CHANNEL]: id(20) }, fetcher })
  assert.deepEqual([later.items.length, later.cursors[CHANNEL]], [150, id(150)])
  const blank = await collectDiscord({ token: 'synthetic-token', channelIds: [CHANNEL], fetcher: async () => respond([followed(1, '')]) })
  assert.match(blank.warnings[0], /Message Content intent/)
})

test('source failures never expose credentials', async () => {
  const secret = 'synthetic-secret'
  for (const fetcher of [async () => respond({}, 401), async () => { throw new Error(`failed ${secret}`) }, async () => respond({ error: secret }), async () => respond({}, 429, { 'retry-after': '3600' })]) {
    for (const run of [collectDiscord({ token: secret, channelIds: [CHANNEL], fetcher }), collectInstagram({ userId: '1', token: secret, fetcher })]) {
      await assert.rejects(run, error => !error.message.includes(secret) && !error.message.includes('access_token'))
    }
  }
  await assert.rejects(collectDiscord({ token: secret, channelIds: ['../users/@me'], fetcher: async () => assert.fail('must not be called') }))
})

test('Instagram collection uses Business Discovery and keeps permalinks only', async () => {
  let requested
  const { items } = await collectInstagram({ userId: '17800000000000000', token: 'synthetic', fetcher: async url => {
    requested = new URL(url)
    return respond({ business_discovery: { media: { data: [{ id: '1', caption: 'Days of Something', permalink: 'https://www.instagram.com/p/Synthetic1/', timestamp: '2027-01-01T00:00:00+0000', media_url: 'https://cdn.example/x.jpg' }, { id: '2', permalink: 'https://evil.example/p/1/', timestamp: '2027-01-01T00:00:00+0000' }] } } })
  } })
  assert.equal(requested.hostname, 'graph.facebook.com')
  assert.match(requested.searchParams.get('fields'), /^business_discovery\.username\(thatskygame\)/)
  assert.deepEqual(items.map(({ origin, sourceUrl }) => [origin, sourceUrl]), [['instagram-official', 'https://www.instagram.com/p/Synthetic1/'], ['instagram-official', null]])
  assert.ok(!JSON.stringify(items).includes('cdn.example'))
})

test('collecting again keeps decisions, follows pending edits and flags later changes', () => {
  const item = readDiscordMessage(followed(1, 'Season of Example starts soon'), CHANNEL)
  let inbox = inboxWith(item, item)
  assert.deepEqual([inbox.entries.length, inbox.entries[0].suggestedTopic, inbox.entries[0].state], [1, 'season', 'pending'])
  inbox = merge(inbox, [{ ...item, text: 'Patch notes for update 40' }], T1).inbox
  assert.deepEqual([inbox.entries[0].text, inbox.entries[0].suggestedTopic], ['Patch notes for update 40', 'update'])
  inbox = merge(reject(inbox, inbox.entries[0].id, 'duplicate'), [{ ...item, text: 'edited again', sourceDeleted: false }], T2).inbox
  assert.deepEqual([inbox.entries[0].state, inbox.entries[0].text, inbox.entries[0].sourceChanged], ['rejected', 'Patch notes for update 40', true])
  assert.throws(() => reject(inbox, inbox.entries[0].id, 'again'), /already decided/)
  assert.equal(suggestTopic('nothing recognisable'), 'other')
})

test('approval publishes own words, keeps community news unconfirmed and blocks upgrades', () => {
  const inbox = inboxWith(community), entry = inbox.entries[0].id
  const result = approve(inbox, empty, entry, draft, T1), [record] = result.published.records
  assert.deepEqual([record.id, record.status, record.officialUrl], [`intel-20270103-${entry}`, 'unconfirmed', null])
  assert.ok(!JSON.stringify(result.published).includes(community.text), 'raw text stays private')
  assert.throws(() => approve(result.inbox, result.published, entry, draft, T2), /already approved/)
  assert.throws(() => approve(inbox, empty, entry, { ...draft, origin: 'website-official', sourceUrl: 'https://www.thatskygame.com/news/x/' }, T1), /official source/)
  assert.throws(() => approve(inbox, empty, entry, { ...draft, title: { vi: 'Chỉ tiếng Việt' } }, T1), /Refused/)
  assert.throws(() => approve(inbox, empty, entry, { ...draft, sourceUrl: 'https://example.com/?token=1' }, T1), /https link/)
  const long = 'A synthetic sentence that is long enough to count as copied wording from somewhere.'
  const copied = inboxWith({ ...community, text: `Intro. ${long}` })
  assert.throws(() => approve(copied, empty, copied.entries[0].id, { ...draft, summary: { vi: 'Khác.', en: long } }, T1), /own words/)
  const official = inboxWith(readDiscordMessage(followed(1, 'Traveling Spirit'), CHANNEL))
  assert.equal(approve(official, empty, official.entries[0].id, draft, T1).published.records[0].status, 'confirmed')
})

test('corrections, confirmation and removal leave a trace and drop the claim', () => {
  const inbox = inboxWith(community), { published, id: key } = approve(inbox, empty, inbox.entries[0].id, draft, T1)
  assert.throws(() => revise(published, key, 'confirmed', {}, T2), /official link/)
  assert.throws(() => revise(published, key, 'confirmed', { officialUrl: 'https://fan.example/post' }, T2), /official host/)
  assert.throws(() => revise(published, key, 'debunked', {}, T2), /note/)
  const confirmed = revise(published, key, 'confirmed', { officialUrl: 'https://www.thatskygame.com/news/synthetic/' }, T2)
  assert.deepEqual(confirmed.records[0].history.map(({ action }) => action), ['approved', 'confirmed'])
  assert.deepEqual(intelForWindow(confirmed.records, '2027-01-14').map(({ id: value }) => value), [key])
  assert.deepEqual(intelForWindow(revise(published, key, 'debunked', { note: 'wrong' }, T2).records, '2027-01-14'), [])
  const removed = revise(confirmed, key, 'removed', { note: 'requested by the source' }, T2)
  assert.deepEqual([removed.records[0].status, removed.records[0].content, removed.records[0].officialUrl], ['removed', null, null])
  assert.ok(!JSON.stringify(removed).includes('Synthetic'))
  assert.throws(() => revise(removed, key, 'corrected', { note: 'x' }, T2), /cannot change/)
  assert.throws(() => revise(published, key, 'corrected', { note: 'x' }, T0), /chronological/)
})

test('published validation rejects mislabelled or untraceable records', () => {
  const inbox = inboxWith(community), { published } = approve(inbox, empty, inbox.entries[0].id, draft, T1)
  const broken = change => { const copy = globalThis.structuredClone(published.records); change(copy[0], copy); return validatePublishedIntel(copy).valid }
  assert.equal(broken(() => {}), true)
  for (const change of [value => { value.status = 'confirmed' }, value => { value.history = [] }, value => { value.content = null }, value => { value.id = 'leak-1' }, (value, all) => { all.push(value) }]) assert.equal(broken(change), false)
  assert.equal(validateIntelContent({ ...published.records[0].content, expectedTo: '2027-01-01' }).valid, false)
  assert.ok(publishedIntel.every(({ history }) => history[0].action === 'approved'))
})

test('private inbox stays outside Git and is written atomically', async () => {
  assert.throws(() => inboxPath(fileURLToPath(new URL('../../.private', import.meta.url))), /outside every Git/)
  const directory = mkdtempSync(join(tmpdir(), 'sky-intel-'))
  try {
    const path = inboxPath(join(directory, 'nested'))
    assert.deepEqual((await readInbox(path)).entries, [])
    await writeJson(path, inboxWith(community))
    assert.equal((await readInbox(path)).entries.length, 1)
    assert.deepEqual(readdirSync(join(directory, 'nested')), ['inbox.json'])
  } finally { rmSync(directory, { recursive: true, force: true }) }
  const source = readFileSync(new URL('../../src/data/intel/intel.ts', import.meta.url), 'utf8')
  assert.ok(!source.includes('inbox'), 'the web bundle never imports the private inbox')
  assert.equal(existsSync(new URL('../../src/data/intel/inbox.json', import.meta.url)), false)
})

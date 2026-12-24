// Read-only adapters for the two sources the owner asked for. Both use official
// APIs with the owner's own credentials: a bot in the owner's server reading
// channels it was invited to, and Instagram's Business Discovery endpoint.
// Automating a personal Discord account or scraping either site is not supported.
export const OFFICIAL_GUILD = '575762611111592007'
export const OFFICIAL_INSTAGRAM = ['thatskygame']
const CROSSPOSTED = 1 << 1, SOURCE_DELETED = 1 << 3
const snowflake = /^\d{17,20}$/

/** Errors name the source and status only, so a token in a URL or header cannot leak into logs. */
async function getJson(fetcher, label, url, headers) {
  let response
  for (let attempt = 0; attempt < 2; attempt++) {
    try { response = await fetcher(url, { headers, signal: globalThis.AbortSignal.timeout(20_000) }) } catch { throw new Error(`${label}: network failure`) }
    if (response.status !== 429 || attempt) break
    const wait = Number(response.headers.get('retry-after') ?? 1)
    if (!(wait <= 10)) throw new Error(`${label}: rate limited, try again later`)
    await new Promise(resolve => globalThis.setTimeout(resolve, wait * 1000))
  }
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}${response.status === 401 ? ' (check the token)' : response.status === 403 ? ' (the bot cannot read this channel)' : ''}`)
  return response.json()
}

export function readDiscordMessage(message, channelId) {
  const flags = message.flags ?? 0, reference = message.message_reference
  // Only a followed announcement carries both the crosspost flag and its origin.
  const official = Boolean(flags & CROSSPOSTED) && reference?.guild_id === OFFICIAL_GUILD
  const origin = official ? [reference.guild_id, reference.channel_id, reference.message_id] : null
  const embeds = (message.embeds ?? []).flatMap(({ title, description }) => [title, description]).filter(Boolean)
  return { key: `discord:${channelId}:${message.id}`, origin: official ? 'discord-official' : 'discord-community',
    sourceUrl: origin?.every(id => snowflake.test(id)) ? `https://discord.com/channels/${origin.join('/')}` : null,
    observedAt: new Date(message.timestamp).toISOString(), text: [message.content, ...embeds].filter(Boolean).join('\n'),
    // Media is counted, never downloaded.
    attachments: (message.attachments ?? []).length, sourceDeleted: Boolean(flags & SOURCE_DELETED) }
}

export async function collectDiscord({ token, channelIds, cursors = {}, fetcher = globalThis.fetch }) {
  const items = [], next = {}, warnings = []
  for (const channelId of channelIds) {
    if (!snowflake.test(channelId)) throw new Error('Discord: channel IDs are 17-20 digits')
    // Always reread the latest page: followed posts are edited and deleted at the
    // source. Then walk back until the last run's newest message, within a bound.
    const messages = []
    for (let page = 0; page < 10; page++) {
      const before = page ? `&before=${messages.at(-1).id}` : ''
      const batch = await getJson(fetcher, `Discord channel ${channelId}`, `https://discord.com/api/v10/channels/${channelId}/messages?limit=100${before}`,
        { Authorization: `Bot ${token}`, 'User-Agent': 'DiscordBot (https://discord.com, 1.0)' })
      if (!Array.isArray(batch) || batch.some(({ id }) => !snowflake.test(id))) throw new Error(`Discord channel ${channelId}: unexpected response`)
      messages.push(...batch.sort((a, b) => BigInt(a.id) < BigInt(b.id) ? 1 : -1))
      const cursor = cursors[channelId]
      if (batch.length < 100 || !cursor || BigInt(messages.at(-1).id) <= BigInt(cursor)) break
      if (page === 9) warnings.push(`Discord channel ${channelId}: more than 1000 new messages, older ones were not read.`)
    }
    const read = messages.map(message => readDiscordMessage(message, channelId))
    if (read.length && read.every(({ text, attachments }) => !text && !attachments)) warnings.push(`Discord channel ${channelId}: every message is empty. Turn on the Message Content intent for the bot.`)
    items.push(...read)
    if (messages.length) next[channelId] = messages[0].id
  }
  return { items, cursors: { ...cursors, ...next }, warnings }
}

export async function collectInstagram({ userId, token, accounts = OFFICIAL_INSTAGRAM, fetcher = globalThis.fetch }) {
  const items = []
  for (const account of accounts) {
    if (!/^[A-Za-z0-9._]{1,30}$/.test(account)) throw new Error('Instagram: invalid account name')
    const url = new globalThis.URL(`https://graph.facebook.com/v27.0/${encodeURIComponent(userId)}`)
    url.searchParams.set('fields', `business_discovery.username(${account}){username,media.limit(25){id,caption,permalink,timestamp,media_type}}`)
    url.searchParams.set('access_token', token)
    const body = await getJson(fetcher, `Instagram @${account}`, url.href, {})
    const media = body.business_discovery?.media?.data
    if (!Array.isArray(media)) throw new Error(`Instagram @${account}: unexpected response`)
    for (const post of media) {
      const permalink = /^https:\/\/www\.instagram\.com\/[\w./-]+$/.test(post.permalink ?? '') ? post.permalink : null
      items.push({ key: `instagram:${account}:${post.id}`, origin: OFFICIAL_INSTAGRAM.includes(account) ? 'instagram-official' : 'instagram-community', sourceUrl: permalink,
        observedAt: new Date(post.timestamp).toISOString(), text: post.caption ?? '', attachments: 1, sourceDeleted: false })
    }
  }
  return { items, warnings: [] }
}

const topics = [
  ['traveling-spirit', /travell?ing spirit|returning spirit|\bTS\b/i], ['season', /\bseason of\b|new season/i], ['update', /patch notes?|\bupdate \d|\bhotfix\b|maintenance/i],
  ['event', /\bdays of\b|\bevent\b|double (hearts|treasure|season)|radiance|fireworks/i], ['item', /\bcape\b|\bcosmetic|\boutfit\b|\bhair\b|\bmask\b|\bprop\b|\bin-app\b/i],
]
/** A starting guess for the reviewer, never a published value. */
export const suggestTopic = text => topics.find(([, pattern]) => pattern.test(text))?.[0] ?? 'other'

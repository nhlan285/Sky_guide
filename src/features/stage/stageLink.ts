/** Where other pages send people who want to see a spirit on the stage. The stage knows the newest ids; they only know names. */
export const stageLink = ({ who, from }: { who?: string; from?: string }): string => {
  const params = new URLSearchParams()
  if (who) params.set('who', who)
  if (from) params.set('from', from)
  return params.size ? `/seasons?${params}` : '/seasons'
}
export const plainName = (name: string) => name.toLowerCase().replace(/^season of (the )?/, '').replace(/[^a-z0-9]/g, '')
/** Turns such a link into the address of the stage, or null when neither name is known. */
export function stageFromNames(params: URLSearchParams, origins: readonly { id: string; name: string }[], spirits: readonly { id: string; name: string; origin: string }[]): string | null {
  const who = plainName(params.get('who') ?? ''), from = plainName(params.get('from') ?? '')
  const spirit = who ? spirits.find(({ name }) => plainName(name) === who) : undefined, origin = from ? origins.find(({ name }) => plainName(name) === from) : undefined
  return spirit ? `/seasons/${spirit.origin}?spirit=${spirit.id}` : origin ? `/seasons/${origin.id}` : null
}

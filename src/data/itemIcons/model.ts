import { enumeration, failure, nullable, object, success, validateDateTime, validateId } from '../core/index.ts'
import type { DateTime, ID, ValidationError, ValidationResult } from '../core/index.ts'
import { array, nonBlank } from '../catalog/shared.ts'

/** How the icon was tied to the item, from the strongest evidence to the weakest. */
export const iconEvidence = ['file', 'picture', 'spirit', 'name', 'reviewed'] as const
/** `icon`: the game's own drawing of the item. `picture`: the item itself, usually worn by a figure. */
export interface WikiFile { mediaId: string; role: 'icon' | 'picture'; file: string; uploader: string | null; hash: string }
export interface ItemLabel { icon: string; picture: string | null; by: typeof iconEvidence[number] }
export interface ItemIcons {
  schemaVersion: 1; dataVersion: string; generatedAt: DateTime; sourceIds: ('K01' | 'K17')[]; fixture: false
  /** Every icon file held for an item, and the pictures the image manifests do not already list. */
  files: WikiFile[]
  /** One entry per catalogue item; null when no source ties an icon to it. */
  items: Record<ID, ItemLabel | null>
  /** Pictures of another item that the image manifests list here by mistake. */
  misplaced: Record<ID, string[]>
}

const pattern = (expression: RegExp, message: string) => (input: unknown) => typeof input === 'string' && expression.test(input) ? success(input) : failure('invalid_value', message)
const mediaId = pattern(/^wiki-file-\d+$/, 'Expected a Wiki file ID.')
const byItem = <Value>(read: (value: unknown) => ValidationResult<Value>) => (value: unknown): ValidationResult<Record<ID, Value>> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return failure('invalid_type', 'Expected values by item.')
  const errors: ValidationError[] = [], items: Record<ID, Value> = {}
  for (const [id, entry] of Object.entries(value)) {
    const checked = read(entry)
    if (!validateId(id).valid) errors.push({ path: [id], code: 'invalid_value', message: 'Expected an item ID.' })
    else if (checked.valid) items[id] = checked.value
    else errors.push(...checked.errors.map(error => ({ ...error, path: [id, ...error.path] })))
  }
  return errors.length ? { valid: false, errors } : success(items)
}
const label = (value: unknown) => object<ItemLabel>(value, { icon: mediaId, picture: nullable(mediaId), by: enumeration(iconEvidence) })

export function validateItemIcons(input: unknown): ValidationResult<ItemIcons> {
  const result = object<ItemIcons>(input, {
    schemaVersion: value => value === 1 ? success(1 as const) : failure('invalid_value', 'Unsupported icon version.'),
    dataVersion: validateId, generatedAt: validateDateTime, sourceIds: array(enumeration(['K01', 'K17'])),
    fixture: value => value === false ? success(false as const) : failure('invalid_value', 'The public labels must be non-fixture.'),
    files: array(value => object<WikiFile>(value, { mediaId, role: enumeration(['icon', 'picture']), file: nonBlank, uploader: nullable(nonBlank), hash: pattern(/^[a-f0-9]{64}$/, 'Expected a content hash.') })),
    items: byItem(nullable(label)), misplaced: byItem(array(mediaId)),
  })
  if (!result.valid) return result
  const roles = new Map(result.value.files.map(file => [file.mediaId, file.role])), errors: ValidationError[] = []
  if (roles.size !== result.value.files.length) errors.push({ path: ['files'], code: 'duplicate_id', message: 'One entry per file.' })
  for (const [id, entry] of Object.entries(result.value.items)) {
    if (!entry) continue
    if (roles.get(entry.icon) !== 'icon') errors.push({ path: ['items', id, 'icon'], code: 'invalid_relationship', message: 'The outer image must be an icon.' })
    if (entry.picture && roles.get(entry.picture) === 'icon') errors.push({ path: ['items', id, 'picture'], code: 'invalid_relationship', message: 'An icon is not a picture of the item.' })
  }
  for (const id of Object.keys(result.value.misplaced)) if (!Object.hasOwn(result.value.items, id)) errors.push({ path: ['misplaced', id], code: 'unknown_reference', message: 'Expected a catalogue item.' })
  return errors.length ? { valid: false, errors } : result
}

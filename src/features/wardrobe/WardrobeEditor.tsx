import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { LocalizedText } from '../../data/catalog/types'
import { SLOTS } from '../../data/wardrobe/index'
import type { Slot } from '../../data/wardrobe/index'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, StatusBadge } from '../../shared/ui/primitives'
import { demoDefaultSize, demoPalette } from './demo/demo'
import { editorGeometry as demoGeometry, editorPackage as demoPackage } from './editorPackage'
import { equipCatalogPilot } from './catalogPilot'
import { wardrobeItemIntent, wasWardrobeIntentApplied } from './navigation'
import { createWardrobeState, wardrobeReducer } from './engine'
import { deriveRenderModel } from './model'
import { ItemThumbnail, PaperDoll } from './PaperDoll'
import { wardrobeCopy } from './copy'
import { createOutfitStorage } from './persistence'
import { SavedOutfits } from './SavedOutfits'
import { IncomingOutfit, OutfitShare } from './OutfitShare'
import { wardrobeDraft } from './draft'
import { WardrobeItemIntent } from './WardrobeItemIntent'

const reduce = (state: ReturnType<typeof createWardrobeState>, action: Parameters<typeof wardrobeReducer>[1] | { type: 'catalog_item'; itemId: string }) => action.type === 'catalog_item' ? equipCatalogPilot(state, action.itemId, demoPackage) : wardrobeReducer(state, action, demoPackage)

export function WardrobeEditor() {
  const location = useLocation()
  const { search } = location
  const navigate = useNavigate()
  const { locale } = useLocale()
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  const copy = wardrobeCopy[locale]
  const requestedId = wardrobeItemIntent(search).id
  const navigationState: unknown = location.state
  const requestWasApplied = wasWardrobeIntentApplied(navigationState, requestedId)
  const previousRequest = useRef(requestedId)
  const [outfitStorage] = useState(() => createOutfitStorage(demoPackage, () => window.localStorage))
  const [state, dispatch] = useReducer(reduce, null, () => {
    const initial = createWardrobeState(demoPackage, demoDefaultSize)
    const draft = wardrobeDraft.read(demoPackage)
    const library = outfitStorage.read().value
    const last = library.outfits.find(outfit => outfit.id === library.lastOutfitId)
    const restored = draft ? wardrobeReducer(initial, { type: 'restore_outfit', snapshot: draft }, demoPackage)
      : last ? wardrobeReducer(initial, { type: 'restore_outfit', snapshot: last }, demoPackage) : initial
    return requestedId && !requestWasApplied ? equipCatalogPilot(restored, requestedId, demoPackage) : restored
  })
  const [slot, setSlot] = useState<Slot>(() => demoPackage.items.find(item => item.id === requestedId)?.slot ?? 'cape')
  useEffect(() => {
    if (previousRequest.current === requestedId) return
    previousRequest.current = requestedId
    if (requestedId) {
      dispatch({ type: 'catalog_item', itemId: requestedId })
      const item = demoPackage.items.find(item => item.id === requestedId)
      if (item) setSlot(item.slot)
    }
  }, [requestedId])
  useEffect(() => {
    if (requestWasApplied || !demoPackage.items.some(item => item.id === requestedId && !item.fixture)) return
    // Consume this navigation's action, while keeping its contextual return link.
    // History state survives reload; a fresh lookup Link gets a new empty state.
    const prior = navigationState !== null && typeof navigationState === 'object' ? navigationState : {}
    navigate({ pathname: location.pathname, search, hash: location.hash }, {
      replace: true, state: { ...prior, wardrobeAppliedItem: requestedId },
    })
  }, [requestWasApplied, requestedId, navigate, navigationState, location.pathname, search, location.hash])
  const [panel, setPanel] = useState<'picker' | 'outfit'>('picker')
  const { selection } = state
  useEffect(() => { wardrobeDraft.write(selection, demoPackage) }, [selection])
  const model = useMemo(() => deriveRenderModel(demoPackage, selection, state.effectiveSizeCode), [selection, state.effectiveSizeCode])
  const name = (text: LocalizedText) => text.translations[locale] ?? text.default
  const options = demoPackage.items.filter(item => item.slot === slot)
  const currentIds = selection.equippedBySlot[slot]
  const current = demoPackage.items.find(item => currentIds.includes(item.id))
  const supportedRegions = current?.dyeRegions.filter(region => region.support === 'demo' && region.maskAssetId && demoGeometry.get(region.maskAssetId)?.paths.length) ?? []
  const equipped = demoPackage.items.filter(item => selection.equippedBySlot[item.slot].includes(item.id))
  const activeRules = demoPackage.rules.filter(rule => state.appliedRuleIds.includes(rule.id))
  const ruleReason = (rule: typeof demoPackage.rules[number]) => rule.id === 'demo-rule-tile-small' ? copy.ruleTileSmall : rule.reason

  return <div className="wardrobe-editor">
    <div className="wardrobe-intro">
      <div><h1 ref={title} id="page-title" tabIndex={-1}>{copy.title}</h1><p>{copy.subtitle}</p></div>
      <div className="wardrobe-disclosure"><StatusBadge tone="info">{copy.demo}</StatusBadge><p>{copy.disclosure}</p></div>
    </div>
    <WardrobeItemIntent search={search} selectedIds={Object.values(selection.equippedBySlot).flat()} onEquip={id => dispatch({ type: 'catalog_item', itemId: id })} />
    <IncomingOutfit onLoad={snapshot => dispatch({ type: 'restore_outfit', snapshot })} />
    <div className="wardrobe-workspace" data-panel={panel}>
      <section className="wardrobe-preview" aria-labelledby="preview-title">
        <div className="preview-caption"><h2 id="preview-title">{copy.preview}</h2><span>{equipped.length} / {SLOTS.length}</span></div>
        <div className="preview-stage"><PaperDoll model={model} selection={selection} label={copy.previewLabel} /></div>
        <p className="preview-note">{copy.layerHint}</p>
        <p className={`wardrobe-feedback${state.issue || model.warnings.length ? '' : ' wardrobe-feedback--summary'}`} role="status" aria-live="polite">{state.issue ? copy.issues[state.issue] : model.warnings.length ? model.warnings.map(warning => copy.warnings[warning]).join(' ') : equipped.map(item => name(item.name)).join(' · ') || copy.empty}</p>
        {state.issueRuleIds.length > 0 && <ul className="wardrobe-small">{state.issueRuleIds.map(id => {
          const rule = demoPackage.rules.find(entry => entry.id === id)
          return <li key={id}>{id}{rule ? ` · ${ruleReason(rule)}` : ''}</li>
        })}</ul>}
      </section>
      <div className="wardrobe-panel-switch" role="group" aria-label={copy.controls}>
        <Button aria-pressed={panel === 'picker'} aria-controls="wardrobe-picker" onClick={() => setPanel('picker')}>{copy.picker}</Button>
        <Button aria-pressed={panel === 'outfit'} aria-controls="wardrobe-outfit" onClick={() => setPanel('outfit')}>{copy.outfit} · {equipped.length}</Button>
      </div>
      <section id="wardrobe-picker" className="wardrobe-picker wardrobe-panel" aria-labelledby="picker-title">
        <h2 id="picker-title">{copy.picker}</h2>
        <div className="wardrobe-categories" role="group" aria-label={copy.picker}>
          {SLOTS.map(key => <button key={key} type="button" aria-pressed={slot === key} onClick={() => setSlot(key)}>{copy.slots[key]}</button>)}
        </div>
        <div className="wardrobe-items">
          {options.map(item => {
            const selected = currentIds.includes(item.id)
            const replacing = !selected && currentIds.length >= (demoPackage.config.slotPolicies.find(policy => policy.slot === slot)?.maxItems ?? 0)
            return <button className={`wardrobe-item${selected ? ' is-equipped' : ''}`} key={item.id} type="button" aria-pressed={selected}
              onClick={() => {
                if (selected) dispatch({ type: 'unequip', slot, itemId: item.id })
                else if (replacing) dispatch({ type: 'replace', slot, itemId: item.id, replacedItemId: currentIds[0] })
                else dispatch({ type: 'equip', slot, itemId: item.id })
              }}>
              <ItemThumbnail itemId={item.id} />
              <span className="wardrobe-item__name">{name(item.name)}</span>
              <span className="wardrobe-item__state">{selected ? `✓ ${copy.equipped}` : copy.available}</span>
              <span className="wardrobe-item__action">{selected ? copy.unequip : replacing ? copy.replace : copy.equip}</span>
            </button>
          })}
        </div>
        <Button className="button--quiet" disabled={!currentIds.length} onClick={() => dispatch({ type: 'reset_slot', slot })}>{copy.resetSlot}</Button>
        <div className="wardrobe-dye">
          <h3>{copy.colors}{current ? ` · ${name(current.name)}` : ''}</h3>
          {!current ? <p>{copy.dyeHint}</p> : !supportedRegions.length ? <p>{copy.noDye}</p> : <>
            {supportedRegions.map(region => <fieldset key={region.id}>
              <legend>{name(region.label)}</legend>
              <div className="wardrobe-palette">
                {demoPalette.filter(color => region.allowedColors?.includes(color)).map(color => {
                  const selected = selection.dyeByItemRegion[current.id]?.[region.id] === color
                  return <button type="button" key={color} style={{ '--swatch': color } as CSSProperties}
                    aria-label={copy.palette[demoPalette.indexOf(color)]} aria-pressed={selected} title={copy.palette[demoPalette.indexOf(color)]}
                    onClick={() => dispatch({ type: 'set_dye', itemId: current.id, regionId: region.id, color })}><span aria-hidden="true">{selected ? '✓' : ''}</span></button>
                })}
              </div>
              <Button className="button--quiet" onClick={() => dispatch({ type: 'reset_region', itemId: current.id, regionId: region.id })}>{copy.resetRegion}</Button>
            </fieldset>)}
            <button className="wardrobe-text-button" type="button" onClick={() => dispatch({ type: 'reset_item_colors', itemId: current.id })}>{copy.resetColors}</button>
          </>}
        </div>
      </section>
      <section id="wardrobe-outfit" className="wardrobe-outfit wardrobe-panel" aria-labelledby="outfit-title">
        <h2 id="outfit-title">{copy.outfit}</h2>
        <fieldset className="wardrobe-sizes"><legend>{copy.size}</legend>
          {demoPackage.sizes.map((size, index) => <label key={size.code}>
            <input type="radio" name="demo-size" value={size.code} checked={selection.baseSizeCode === size.code} onChange={() => dispatch({ type: 'set_base_size', sizeCode: size.code })} />
            <span>{copy.sizes[index]}</span>
          </label>)}
        </fieldset>
        <p className="wardrobe-small">{copy.sizeNote}</p>
        {activeRules.length > 0 && <div className="wardrobe-rule-output wardrobe-small" role="status" aria-live="polite">
          <p>{copy.ruleTitle}</p>
          <p>{copy.effective}: {copy.sizes[demoPackage.sizes.findIndex(size => size.code === state.effectiveSizeCode)]}<br />{copy.base}: {copy.sizes[demoPackage.sizes.findIndex(size => size.code === selection.baseSizeCode)]}</p>
          {activeRules.map(rule => <p key={rule.id}>{ruleReason(rule)}</p>)}
        </div>}
        <ul className="wardrobe-equipped">
          {SLOTS.map(key => <li key={key}><span className="wardrobe-equipped__slot">{copy.slots[key]}</span>
            {selection.equippedBySlot[key].length ? selection.equippedBySlot[key].map(id => {
              const item = demoPackage.items.find(entry => entry.id === id)
              return <div key={id}><span>{item && name(item.name)}</span><button type="button" aria-label={`${copy.unequip} ${item && name(item.name)}`} onClick={() => dispatch({ type: 'unequip', slot: key, itemId: id })}>{copy.unequip}</button></div>
            }) : <span className="wardrobe-small">{copy.empty}</span>}
          </li>)}
        </ul>
        <div className="wardrobe-actions">
          <Button onClick={() => dispatch({ type: 'random_outfit', seed: Math.floor(Math.random() * 0x100000000) })}>{copy.random}</Button>
          <Button className="button--quiet" onClick={() => dispatch({ type: 'reset_outfit' })}>{copy.resetOutfit}</Button>
        </div>
        <p className="wardrobe-small">{copy.session}</p>
        <SavedOutfits storage={outfitStorage} selection={selection} onLoad={snapshot => dispatch({ type: 'restore_outfit', snapshot })} />
      </section>
    </div>
    <OutfitShare selection={selection} />
  </div>
}

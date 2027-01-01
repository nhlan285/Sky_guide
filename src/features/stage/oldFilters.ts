const old = ['category', 'slot', 'season', 'spirit', 'acquisition', 'page']
export const usesOldFilters = (params: URLSearchParams) => old.some(key => params.has(key))
export const withoutOldFilters = (params: URLSearchParams) => { const next = new URLSearchParams(params); for (const key of old) next.delete(key); return next }

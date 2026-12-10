import { useState, useMemo, memo, useDeferredValue } from 'react'
import { Search, X, Plus, Watch, Heart, SearchX, CloudOff, RefreshCw } from 'lucide-react'
import WatchCard from './WatchCard'

const SORTS = {
  newest: { label: 'Recently added', fn: (a, b) => b.ts - a.ts },
  oldest: { label: 'Oldest first',   fn: (a, b) => a.ts - b.ts },
  brand:  { label: 'Brand A–Z',      fn: (a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model) },
  year:   { label: 'Year (newest)',  fn: (a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0) },
}

const COPY = {
  collection: {
    eyebrow: 'Your collection',
    title: 'Collection',
    emptyTitle: 'Start your collection',
    emptyText: 'Add the first watch you own. Type its name and we’ll look up the specifications for you.',
    EmptyIcon: Watch,
  },
  wishlist: {
    eyebrow: 'Future acquisitions',
    title: 'Wishlist',
    emptyTitle: 'Nothing on your wishlist',
    emptyText: 'Save the watches you’re hunting for. When you buy one, move it to your collection in a click.',
    EmptyIcon: Heart,
  },
}

function summarize(list, page) {
  if (!list.length) return page === 'collection' ? 'No watches yet' : 'No watches saved yet'
  const n = list.length
  const brands = new Set(list.map(w => w.brand)).size
  const parts = [`${n} ${n === 1 ? 'watch' : 'watches'}`, `${brands} ${brands === 1 ? 'brand' : 'brands'}`]
  if (page === 'collection') {
    const since = new Date(Math.min(...list.map(w => w.ts))).getFullYear()
    if (Number.isFinite(since)) parts.push(`catalogued since ${since}`)
  }
  return parts.join(' · ')
}

function SkeletonGrid() {
  return (
    <div className="grid" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i}>
          <div className="skeleton skeleton-media" />
          <div className="skeleton skeleton-line" style={{ width: '40%' }} />
          <div className="skeleton skeleton-line" style={{ width: '75%', height: '20px' }} />
        </div>
      ))}
    </div>
  )
}

function Gallery({ watches, loading, error, onRetry, currentPage, onWatchClick, onAddClick }) {
  const [sort, setSort]               = useState('newest')
  const [query, setQuery]             = useState('')
  const [brandFilter, setBrandFilter] = useState({ page: currentPage, brand: null })
  const deferredQuery = useDeferredValue(query)
  // The brand filter belongs to the list it was picked on.
  const activeBrand = brandFilter.page === currentPage ? brandFilter.brand : null
  const setActiveBrand = brand => setBrandFilter({ page: currentPage, brand })

  const pageWatches = useMemo(() => watches.filter(w => w.list === currentPage), [watches, currentPage])

  const brands = useMemo(() => {
    const counts = new Map()
    for (const w of pageWatches) counts.set(w.brand, (counts.get(w.brand) || 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [pageWatches])

  const displayed = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    let list = activeBrand ? pageWatches.filter(w => w.brand === activeBrand) : pageWatches
    if (q) list = list.filter(w => `${w.brand} ${w.model} ${w.ref} ${w.year} ${w.notes}`.toLowerCase().includes(q))
    return [...list].sort(SORTS[sort].fn)
  }, [pageWatches, activeBrand, deferredQuery, sort])

  const copy = COPY[currentPage]
  const filtering = Boolean(query.trim() || activeBrand)
  const clearFilters = () => { setQuery(''); setActiveBrand(null) }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">{copy.eyebrow}</div>
          <h1 className="page-title">{copy.title}</h1>
          <p className="page-summary tabular">{loading ? 'Loading your vault…' : summarize(pageWatches, currentPage)}</p>
        </div>
      </div>

      {loading && <SkeletonGrid />}

      {!loading && error && (
        <div className="empty" role="alert">
          <div className="empty-icon" aria-hidden="true"><CloudOff size={28} strokeWidth={1.5} /></div>
          <h2>Couldn’t load your vault</h2>
          <p>Check your connection and try again. Nothing has been lost.</p>
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            <RefreshCw size={18} aria-hidden="true" /> Try again
          </button>
        </div>
      )}

      {!loading && !error && pageWatches.length === 0 && (
        <div className="empty">
          <div className="empty-icon" aria-hidden="true"><copy.EmptyIcon size={28} strokeWidth={1.5} /></div>
          <h2>{copy.emptyTitle}</h2>
          <p>{copy.emptyText}</p>
          <button type="button" className="btn btn-primary" onClick={onAddClick}>
            <Plus size={18} aria-hidden="true" /> Add watch
          </button>
        </div>
      )}

      {!loading && !error && pageWatches.length > 0 && (
        <>
          <div className="toolbar">
            <div className="search" role="search">
              <Search size={18} aria-hidden="true" />
              <input
                className="input"
                type="search"
                placeholder="Search brand, model or reference"
                aria-label={`Search your ${currentPage}`}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape' && query) { e.stopPropagation(); setQuery('') } }}
              />
              {query && (
                <button type="button" className="icon-btn" onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={18} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="sort">
              <label className="label" htmlFor="sort-select">Sort by</label>
              <select id="sort-select" className="select" value={sort} onChange={e => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
              </select>
            </div>
          </div>

          {brands.length >= 2 && (
            <div className="chips" role="group" aria-label="Filter by brand">
              <button type="button" className="chip" aria-pressed={!activeBrand} onClick={() => setActiveBrand(null)}>
                All brands <span className="chip-count">{pageWatches.length}</span>
              </button>
              {brands.map(([brand, count]) => (
                <button
                  key={brand}
                  type="button"
                  className="chip"
                  aria-pressed={activeBrand === brand}
                  onClick={() => setActiveBrand(activeBrand === brand ? null : brand)}
                >
                  {brand} <span className="chip-count">{count}</span>
                </button>
              ))}
            </div>
          )}

          {filtering && displayed.length > 0 && (
            <p className="results-note" aria-live="polite">
              Showing {displayed.length} of {pageWatches.length}
            </p>
          )}

          {displayed.length === 0 ? (
            <div className="empty" aria-live="polite">
              <div className="empty-icon" aria-hidden="true"><SearchX size={28} strokeWidth={1.5} /></div>
              <h2>No matches</h2>
              <p>Nothing in your {currentPage} matches {query.trim() ? `“${query.trim()}”` : 'this filter'}{query.trim() && activeBrand ? ` within ${activeBrand}` : ''}.</p>
              <button type="button" className="btn btn-secondary" onClick={clearFilters}>Clear filters</button>
            </div>
          ) : (
            <div className="grid">
              {displayed.map((watch, i) => (
                <WatchCard key={watch.id} watch={watch} index={i} onOpen={onWatchClick} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

export default memo(Gallery)

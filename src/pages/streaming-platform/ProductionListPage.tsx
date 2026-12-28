import { FileField } from '../../components/fields/FileField'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchProductions, reloadConfig, createProduction } from './api'
import type { ProductionSummary } from './types'
import { useAuth } from '../../auth/AuthContext'
import { DynamicFormDialog } from '../../components/ui/DynamicFormDialog'
import { Button } from '../../components/ui/Button'
import { useNotification } from '../../components/ui/Notification'
import { TextField } from '../../components/fields/TextField'
import { NumberField } from '../../components/fields/NumberField'
import { SelectField } from '../../components/fields/SelectField'
import { TextArea } from '../../components/fields/TextArea'
import { LazyImage } from '../../components/ui/LazyImage'
import { useIsTv } from '../../common/hooks/useIsTv'
import styles from './ProductionListPage.module.css'

// ---- Filter state ----
interface Filters {
  types: Set<string>
  categories: Set<string>
  countries: Set<string>
  tags: Set<string>
  year: string | null
  minRating: string | null
  audioLang: string | null
}

function emptyFilters(): Filters {
  return { types: new Set(), categories: new Set(), countries: new Set(), tags: new Set(), year: null, minRating: null, audioLang: null }
}

function filtersActive(f: Filters, search: string) {
  return search.trim() !== '' || f.types.size > 0 || f.categories.size > 0 || f.countries.size > 0 ||
    f.tags.size > 0 || f.year != null || f.minRating != null || f.audioLang != null
}

function toggleSet<T>(prev: Set<T>, val: T): Set<T> {
  const next = new Set(prev)
  next.has(val) ? next.delete(val) : next.add(val)
  return next
}

// ---- Card component ----
function ProductionCard({ p, wide, isTv }: { p: ProductionSummary; wide?: boolean; isTv: boolean }) {
  return (
    <Link
      to={`/streaming/production/${encodeURIComponent(p.productionName)}`}
      className={`${styles.card} ${wide ? styles.cardWide : ''} ${isTv ? styles.cardTv : ''}`}
    >
      <div className={styles.poster}>
        <LazyImage
          src={p.posterUrl}
          alt={p.title ?? p.productionName}
          rootMargin={isTv ? '600px' : '300px'}
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />
      </div>
      <div className={styles.cardInfo}>
        <div className={styles.cardTitle}>{p.title || p.productionName}</div>
        <div className={styles.cardMeta}>
          {p.releaseYearStart && <span>{p.releaseYearStart}</span>}
          {p.rating != null && <span>★ {p.rating.toFixed(1)}</span>}
          {p.type && <span className={styles.cardType}>{p.type === 'TV_SERIES' ? 'TV' : 'Movie'}</span>}
        </div>
      </div>
    </Link>
  )
}

// ---- Add Production Dialog ----
function AddProductionDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { showNotification } = useNotification()
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState('movie')
  const [format, setFormat] = useState('mp4')
  const [description, setDescription] = useState('')
  const [rating, setRating] = useState('')
  const [yearStart, setYearStart] = useState('')
  const [yearEnd, setYearEnd] = useState('')
  const [country, setCountry] = useState('')
  const [categories, setCategories] = useState('')
  const [tags, setTags] = useState('')
  const [poster, setPoster] = useState<File | null>(null)

  const submit = async () => {
    if (!name.trim()) { showNotification('Name is required', 'error'); return }
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append('name', name.trim())
      fd.append('type', type)
      fd.append('videoFormat', format)
      const metadata = { description, rating, yearStart, yearEnd, country, categories, tags }
      for (const [field, value] of Object.entries(metadata)) {
        if (value) fd.append(field, value)
      }
      if (poster) fd.append('poster', poster)
      await createProduction(fd)
      showNotification(`Production "${name}" created`, 'success')
      onCreated()
      onClose()
    } catch {
      showNotification('Failed to create production', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <DynamicFormDialog open title="Add Production" onClose={onClose} width="min(90vw, 640px)"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={busy}>{busy ? 'Creating…' : 'Create'}</Button>
        </>
      }
    >
      <TextField label="Name *" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      <div className={styles.addRow2}>
        <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)}
          options={[{ value: 'movie', label: 'Movie' }, { value: 'tv_series', label: 'TV Series' }]} />
        <SelectField label="Video Format" value={format} onChange={(e) => setFormat(e.target.value)}
          options={[{ value: 'mp4', label: 'MP4' }, { value: 'hls', label: 'HLS' }]} />
      </div>
      <TextArea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className={styles.addRow2}>
        <NumberField label="Rating (0–10)" value={rating === '' ? '' : Number(rating)} min={0} max={10} step={0.1}
          onChange={(v) => setRating(v === '' ? '' : String(v))} />
        <TextField label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
      </div>
      <div className={styles.addRow2}>
        <NumberField label="Year Start" value={yearStart === '' ? '' : Number(yearStart)} min={1900} max={2100}
          onChange={(v) => setYearStart(v === '' ? '' : String(v))} />
        <NumberField label="Year End" value={yearEnd === '' ? '' : Number(yearEnd)} min={1900} max={2100}
          onChange={(v) => setYearEnd(v === '' ? '' : String(v))} />
      </div>
      <TextField label="Categories (comma-separated)" value={categories} onChange={(e) => setCategories(e.target.value)} placeholder="Action, Drama, Sci-Fi" />
      <TextField label="Tags (comma-separated)" value={tags} onChange={(e) => setTags(e.target.value)} />
      <FileField label="Poster (image)" accept="image/*" value={poster} onChange={setPoster} />
    </DynamicFormDialog>
  )
}

// ---- Main page ----
export default function ProductionListPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ROLE_USER'
  const { showNotification } = useNotification()
  const isTv = useIsTv()

  const [productions, setProductions] = useState<ProductionSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [showFilters, setShowFilters] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [reloading, setReloading] = useState(false)

  const load = () => {
    setLoading(true)
    fetchProductions()
      .then((res) => setProductions(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  // Derived filter options from actual data
  const options = useMemo(() => {
    const cats = new Set<string>()
    const countries = new Set<string>()
    const tags = new Set<string>()
    const years = new Set<string>()
    const langs = new Set<string>()
    for (const p of productions) {
      p.categories?.forEach((c) => cats.add(c))
      if (p.country) countries.add(p.country)
      p.tags?.forEach((t) => tags.add(t))
      if (p.releaseYearStart) years.add(String(p.releaseYearStart))
      p.audioLang?.forEach((l) => langs.add(l))
    }
    return {
      categories: [...cats].sort(),
      countries: [...countries].sort(),
      tags: [...tags].sort(),
      years: [...years].sort((a, b) => Number(b) - Number(a)),
      langs: [...langs].sort(),
    }
  }, [productions])

  const isActive = filtersActive(filters, search)

  const filtered = useMemo(() => {
    if (!isActive) return productions
    const q = search.toLowerCase().trim()
    return productions.filter((p) => {
      if (q) {
        const hit = p.title?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.categories?.some((c) => c.toLowerCase().includes(q)) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
        if (!hit) return false
      }
      if (filters.types.size > 0 && !filters.types.has(p.type ?? '')) return false
      if (filters.categories.size > 0 && !p.categories?.some((c) => filters.categories.has(c))) return false
      if (filters.countries.size > 0 && !filters.countries.has(p.country ?? '')) return false
      if (filters.tags.size > 0 && !p.tags?.some((t) => filters.tags.has(t))) return false
      if (filters.year && String(p.releaseYearStart) !== filters.year) return false
      if (filters.minRating && (p.rating == null || p.rating < Number(filters.minRating))) return false
      if (filters.audioLang && !p.audioLang?.includes(filters.audioLang)) return false
      return true
    })
  }, [productions, search, filters, isActive])

  // Category sections for default (non-filtered) view
  const categorySections = useMemo(() => {
    const map = new Map<string, ProductionSummary[]>()
    for (const p of productions) {
      const cats = p.categories?.length ? p.categories : ['Uncategorized']
      for (const c of cats) {
        if (!map.has(c)) map.set(c, [])
        map.get(c)!.push(p)
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1].length - a[1].length)
  }, [productions])

  // Filtered view grouped by type
  const filteredSections = useMemo(() => {
    const movies = filtered.filter((p) => p.type === 'MOVIE')
    const tv = filtered.filter((p) => p.type === 'TV_SERIES')
    const other = filtered.filter((p) => p.type !== 'MOVIE' && p.type !== 'TV_SERIES')
    const out: { title: string; items: ProductionSummary[] }[] = []
    if (movies.length) out.push({ title: `🎬 Movies (${movies.length})`, items: movies })
    if (tv.length) out.push({ title: `📺 TV Series (${tv.length})`, items: tv })
    if (other.length) out.push({ title: `🎭 Other (${other.length})`, items: other })
    return out
  }, [filtered])

  const handleReload = async () => {
    setReloading(true)
    try {
      await reloadConfig()
      showNotification('Config reloaded', 'success')
      load()
    } catch {
      showNotification('Failed to reload config', 'error')
    } finally {
      setReloading(false)
    }
  }

  function filterRow(key: keyof Filters, label: string, values: string[], format = (value: string) => value) {
    if (!values.length) return null
    const selected = filters[key]
    return <div className={styles.filterRow}>
      <span className={styles.filterLabel}>{label}</span>
      <div className={styles.filterChips}>
        {values.map(value => {
          const active = selected instanceof Set ? selected.has(value) : selected === value
          return <Button key={value} aria-pressed={active} variant={active ? 'primary' : 'secondary'} size="sm"
            onClick={() => setFilters(current => {
              const previous = current[key]
              const next = previous instanceof Set ? toggleSet(previous, value) : previous === value ? null : value
              return { ...current, [key]: next }
            })}>{format(value)}</Button>
        })}
      </div>
    </div>
  }

  const clearFilters = () => { setFilters(emptyFilters()); setSearch('') }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Streaming</h1>
        <div className={styles.headerActions}>
          {isAdmin && (
            <>
              <button className={styles.iconBtn} onClick={handleReload} disabled={reloading} title="Reload Config">
                🔄 {reloading ? '…' : 'Reload'}
              </button>
              <button className={styles.iconBtn} onClick={() => setShowAddDialog(true)} title="Add Production">
                ＋ New Production
              </button>
            </>
          )}
          <button
            className={showFilters ? styles.iconBtnActive : styles.iconBtn}
            onClick={() => setShowFilters((p) => !p)}
            title="Filters"
          >
            ⚙ Filters{isActive && !showFilters ? ' •' : ''}
          </button>
          <Link to="/remote" className={styles.iconBtn}>📱 Remote</Link>
          <Link to="/streaming/tv-pairing" className={styles.iconBtn}>📺 TV Pair</Link>
        </div>
      </div>

      <div className={styles.searchBar}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Search title, description, tags…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {showFilters && (
        <div className={styles.filterPanel}>
          {filterRow('types', 'Type', ['MOVIE', 'TV_SERIES', 'OTHER'],
            type => type === 'MOVIE' ? 'Movie' : type === 'TV_SERIES' ? 'TV Series' : 'Other')}
          {filterRow('categories', 'Category', options.categories)}
          {filterRow('countries', 'Country', options.countries)}
          {filterRow('tags', 'Tags', options.tags)}
          {filterRow('year', 'Year', options.years)}
          {filterRow('minRating', 'Rating', ['6', '7', '8', '9'], rating => rating + '+')}
          {filterRow('audioLang', 'Audio', options.langs, lang => lang.toUpperCase())}
          {isActive && <Button variant="ghost" size="sm" onClick={clearFilters}>Clear all filters</Button>}
        </div>
      )}

      <div className={styles.scrollArea}>
        {loading ? (
          <div className={styles.loading}>Loading…</div>
        ) : isActive ? (
          // Filtered view — grouped by type
          filteredSections.length === 0 ? (
            <div className={styles.empty}>No productions found.</div>
          ) : (
            filteredSections.map(({ title, items }) => (
              <div key={title} className={styles.section}>
                <div className={styles.sectionTitle}>{title}</div>
                <div className={`${styles.grid} ${isTv ? styles.gridTv : ''}`}>
                  {items.map((p) => <ProductionCard key={p.productionName} p={p} wide isTv={isTv} />)}
                </div>
              </div>
            ))
          )
        ) : (
          // Default view — Netflix carousels by category
          categorySections.map(([cat, items]) => (
            <div key={cat} className={styles.categorySection}>
              <div className={styles.categoryHeader}>
                <span className={styles.categoryTitle}>📂 {cat}</span>
                <span className={styles.categoryCount}>{items.length}</span>
              </div>
              <div className={styles.carousel}>
                {items.map((p) => <ProductionCard key={p.productionName} p={p} isTv={isTv} />)}
              </div>
            </div>
          ))
        )}
      </div>

      {showAddDialog && (
        <AddProductionDialog
          onClose={() => setShowAddDialog(false)}
          onCreated={load}
        />
      )}
    </div>
  )
}

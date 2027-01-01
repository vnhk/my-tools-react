import test from 'node:test'
import assert from 'node:assert/strict'
import client from '../src/api/client'
import {toPage} from '../src/api/crud'
import {walletsApi, vehicleApi} from '../src/api/investments'
import {tasksApi} from '../src/api/projects'
import {interviewSessionsApi} from '../src/api/interview'

test('Plain arrays and paged lists preserve their totals', () => {
  assert.equal(toPage(['a','b']).totalElements,2)
  assert.equal(toPage({...toPage(['a']),totalElements:12}).totalElements,12)
})

test('Shared resources keep the original paths, filters and nested IDs', async t => {
  const get = t.mock.method(client, 'get', () => Promise.resolve({data:[]}))
  const put = t.mock.method(client, 'put', () => Promise.resolve({data:{}}))
  const remove = t.mock.method(client, 'delete', () => Promise.resolve({}))
  await tasksApi.getAll({page:1, status:['Open','Testing']})
  await interviewSessionsApi.getById('A')
  await walletsApi.updateSnapshot('wallet','snapshot',{})
  await vehicleApi.deleteSnapshot('car','snapshot')
  assert.deepEqual(get.mock.calls.map(c=>c.arguments),[
    ['/project-management/tasks',{params:{page:1,status:['Open','Testing']}}],
    ['/interview/sessions/A']
  ])
  assert.deepEqual(put.mock.calls[0].arguments,['/invest-track/wallets/wallet/snapshots/snapshot',{}])
  assert.deepEqual(remove.mock.calls[0].arguments,['/invest-track/vehicle/car/snapshots/snapshot'])
})

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TextField } from '../src/components/fields/TextField'
import { NumberField } from '../src/components/fields/NumberField'
import { TextArea } from '../src/components/fields/TextArea'

test('Shared fields keep labels, errors and input-specific attributes', () => {
  const name = renderToStaticMarkup(createElement(TextField, { label: 'First name', error: 'Missing name' }))
  assert.match(name, /for="([^"]+)".*<input id="\1"/)
  assert.match(name, /Missing name/)
  const amount = renderToStaticMarkup(createElement(NumberField, { id: 'amount', label: 'Amount', value: 0, required: true }))
  assert.match(amount, /for="amount"/)
  assert.match(amount, /value="0"/)
  assert.match(amount, /required=""/)
  const details = renderToStaticMarkup(createElement(TextArea, { label: 'Notes', rows: 4 }))
  assert.match(details, /for="([^"]+)".*<textarea id="\1".*rows="4"/)
})

test('Labels with identical text point to different fields in the same form', () => {
  const field = () => createElement(TextField, { label: 'Name' })
  const html = renderToStaticMarkup(createElement('form', null, field(), field()))
  const ids = Array.from(html.matchAll(/id="([^"]+)"/g), match => match[1])
  assert.equal(new Set(ids).size, 2)
  assert.deepEqual(Array.from(html.matchAll(/for="([^"]+)"/g), match => match[1]), ids)
})

import { formatSize, formatDate } from '../src/utils/fileDisplay'

test('File browser and trash use the same size thresholds and missing values', () => {
  assert.deepEqual([null, 0, 1023, 1024, 1024 ** 2, 1024 ** 3].map(formatSize),
    ['—', '0 B', '1023 B', '1.0 KB', '1.0 MB', '1.00 GB'])
  assert.equal(formatDate(null), '—')
  const date = '2026-03-03T13:29:00'
  assert.equal(formatDate(date), '03 Mar 2026')
  assert.match(formatDate(date, true), /13:29/)
})

import { mediaTime, videoTime } from '../src/utils/mediaTime'

test('Playback clocks preserve elapsed minutes and optional video hours', () => {
  assert.deepEqual([undefined, NaN, -1, Infinity, 0, 60.9, 3601].map(mediaTime),
    ['0:00', '0:00', '0:00', '0:00', '0:00', '1:00', '60:01'])
  assert.deepEqual([3599.8, 3600, 3725, 36000].map(videoTime), ['59:59', '1:00:00', '1:02:05', '10:00:00'])
})

import { useTableState } from '../src/hooks/useTableState'

test('Shared pagination keeps per-view sort defaults and only exposes search when enabled', () => {
  function TableProbe() {
    const { pagingProps, tableProps } = useTableState({ sortBy: 'name', sortDir: 'desc', pageSize: 10 })
    assert.equal(pagingProps.page, 0)
    assert.equal(pagingProps.pageSize, 10)
    assert.equal(pagingProps.sortBy, 'name')
    assert.equal(pagingProps.sortDir, 'desc')
    assert.equal('onSearchChange' in pagingProps, false)
    assert.equal(tableProps.searchValue, '')
    assert.equal(typeof tableProps.onSearchChange, 'function')
    assert.equal(pagingProps.onPageChange, tableProps.onPageChange)
    return null
  }
  renderToStaticMarkup(createElement(TableProbe))
})

import { snapshotDates } from '../src/pages/invest-track/snapshotDates'

test('Charts stay chronological when tables show latest first and preserve ties', () => {
  const data = ['2025-02-01', '2025-01-01', '2025-02-01'].map((snapshotDate, id) => ({ id, snapshotDate }))
  const { chronological, rows } = snapshotDates(data, {
    sortDir: 'desc', sortBy: 'snapshotDate', page: 0, pageSize: 10,
  })
  assert.deepEqual(chronological.map(r => r.id), [1, 0, 2])
  assert.deepEqual(rows.map(r => r.id), [0, 2, 1])
  assert.deepEqual(data.map(r => r.id), [0, 1, 2])
})

import { qrGenerate, qrPoll } from '../src/api/auth'

test('QR login only requests room pairing on TV and sends the poll token separately', async t => {
  const post = t.mock.method(client, 'post', () => Promise.resolve({ data: {} }))
  const get = t.mock.method(client, 'get', () => Promise.resolve({ data: {} }))
  await qrGenerate()
  await qrGenerate('test-room')
  await qrPoll('test-poll')
  assert.deepEqual(post.mock.calls.map(call => call.arguments), [
    ['/auth/qr/generate', {}], ['/auth/qr/generate', { roomId: 'test-room' }],
  ])
  assert.deepEqual(get.mock.calls[0].arguments, ['/auth/qr/poll', { params: { pollToken: 'test-poll' } }])
})

import { toggleSet } from '../src/utils/toggleSet'
import { matchesProduction } from '../src/pages/streaming-platform/productionFilters'
import type { ProductionSummary } from '../src/pages/streaming-platform/types'

test('Selection toggles create new sets and preserve other filters', () => {
  const original = new Set(['A', 'B'])
  const removed = toggleSet(original, 'B')
  assert.deepEqual([...original], ['A', 'B'])
  assert.deepEqual([...removed], ['A'])
  assert.deepEqual([...toggleSet(removed, 'C')], ['A', 'C'])
})

test('TV search includes the folder, while both viewers respect category and type', () => {
  const film = { type: 'MOVIE', title: 'Moon', categories: ['Adventure'], productionName: 'album1' } as ProductionSummary
  const any = new Set<string>()
  assert.equal(matchesProduction(film, 'album1', any, any), false)
  assert.equal(matchesProduction(film, 'album1', any, any, true), true)
  assert.equal(matchesProduction(film, 'moon', new Set(['OTHER']), any), false)
  assert.equal(matchesProduction(film, 'moon', any, new Set(['Comedy'])), false)
  assert.equal(matchesProduction(film, 'moon', any, new Set(['Adventure'])), true)
})

import { fieldChoices, getEntityConfigs } from '../src/api/entityConfig'
import { DynamicForm } from '../src/components/ui/DynamicForm'

test('Forms and filters prioritize static values and respect empty dynamic results', () => {
  const dynamic = { strValues: null, intValues: null, dynamicStrValues: true, dynamicStrValuesList: ['config'] }
  assert.deepEqual(fieldChoices(dynamic), ['config'])
  assert.deepEqual(fieldChoices(dynamic, []), [])
  assert.deepEqual(fieldChoices({ ...dynamic, intValues: [0, 1] }, ['other']), ['0', '1'])
  assert.deepEqual(fieldChoices({ ...dynamic, strValues: ['active'] }, ['other']), ['active'])
  assert.equal(fieldChoices({ ...dynamic, dynamicStrValues: false, dynamicStrValuesList: [] }), undefined)
})

test('Config requests deduplicate, retry on failure and distinguish an empty selection from zero', async t => {
  const rank = {field: 'rank', displayName: 'Rank', dataType: 'NUMBER', intValues: [0, 1], inSaveForm: true}
  const get = t.mock.method(client, 'get', async () => ({data: {Test: {rank}}}))
  get.mock.mockImplementationOnce(async () => { throw new Error('Offline') })
  await assert.rejects(getEntityConfigs(), /Offline/)
  await Promise.all([getEntityConfigs(), getEntityConfigs()])
  assert.equal(get.mock.calls.length, 2)
  const render = (value: number | null) => renderToStaticMarkup(createElement(DynamicForm, {
    entityName: 'Test', mode: 'save', values: { rank: value }, onChange: () => {},
  }))
  assert.match(render(null), /— Select —/)
  assert.match(render(0), />0<\/span>/)
})

import { apiError } from '../src/api/errors'
import { ingredientsApi } from '../src/api/cookBook'
import { budgetEntriesApi } from '../src/api/investments'
import { saveReceipt } from '../src/pages/invest-track/hooks/saveReceipt'

test('API messages handle empty, structured and proxy error bodies', () => {
  const message = (data: unknown) => apiError({ isAxiosError: true, response: { data } }, 'Try again')
  assert.equal(message({ message: 'Conflict', error: 'Bad request' }), 'Conflict')
  assert.equal(message({ message: ' ', error: 'Invalid category' }), 'Invalid category')
  assert.equal(message({ message: { code: 400 } }), 'Try again')
  assert.equal(message('<html>Bad gateway</html>'), 'Try again')
})

test('Empty nutrition scan does not become an ingredient', async t => {
  const results = [[], {name: 'Yogurt'}]
  t.mock.method(client, 'post', async () => ({data: results.shift()}))
  assert.equal(await ingredientsApi.scanNutritionTable('empty'), null)
  assert.deepEqual(await ingredientsApi.scanNutritionTable('label'), { name: 'Yogurt' })
})

test('Partial receipt saves retain the attachment and resume at the first unconfirmed entry', async t => {
  const file = { name: 'receipt.png' } as File
  const entries = [{category: 'Food'}, {category: 'Travel'}, {category: 'Other'}]
  const calls: string[] = []
  t.mock.method(budgetEntriesApi, 'createWithAttachments', async (entry: typeof entries[number], files: File[]) => {
    assert.equal(files[0], file)
    calls.push(entry.category)
    if (calls.length === 2) throw new Error('Rejected')
  })
  const first = await saveReceipt(entries, file)
  assert.equal(first.ok, false)
  assert.equal(first.saved, 1)
  assert.deepEqual(await saveReceipt(entries.slice(first.saved), file), { ok: true, saved: 2 })
  assert.deepEqual(calls, ['Food', 'Travel', 'Travel', 'Other'])
})

import { summarizeBudget } from '../src/pages/invest-track/budgetAnalytics'
import { aggregateAllWallets, walletTotals, earningsPoint, applyPeriodAgg } from '../src/pages/invest-track/components/seriesUtils'
import { ChartTooltip } from '../src/pages/invest-track/components/ChartTooltip'
import { PLN } from '../src/pages/invest-track/components/dashboardFormatters'

test('Dashboard tooltip shows the exact point date even when a tick is missing or abbreviated', () => {
  for (const label of [undefined, 'Feb', 3]) {
    const html = renderToStaticMarkup(createElement(ChartTooltip, {
      active: true, label,
      payload: [
        { name: 'Balance', value: 0 },
        { name: 'Deposits', value: 150, payload: { date: '2024-02-29' } },
        { name: 'Unavailable', value: null },
      ],
    }))
    assert.match(html, /<strong[^>]*>2024-02-29<\/strong>.*Balance.*Deposits/)
    assert.ok(html.includes(PLN(0)) && html.includes(PLN(150)))
    assert.doesNotMatch(html, /Unavailable/)
  }
})

test('Chart tooltips keep monthly, projection and fallback labels at their original precision', () => {
  for (const [point, expected] of [
    [{ month: '2026-03' }, '2026-03'],
    [{ label: '+1y (2027)' }, '+1y (2027)'],
    [undefined, 'Today'],
  ] as const) {
    const props = {
      label: 'Today', payload: [{ name: 'Best', value: 0.125, payload: point }],
      format: (value: number) => (value * 100).toFixed(1) + '%',
    }
    const html = renderToStaticMarkup(createElement(ChartTooltip, { ...props, active: true }))
    assert.ok(html.includes(`>${expected}</strong>`))
    assert.match(html, /12\.5%/)
    assert.equal(renderToStaticMarkup(createElement(ChartTooltip, { ...props, active: false })), '')
  }
})

test('Category and tag rankings reflect the same inclusive dates and category selection', () => {
  const item = { entryDate: '2026-03-01', entryType: 'Expense', currency: 'PLN', value: 16, category: 'Food', tags: 'local, local' }
  const stats = summarizeBudget([
    item, { ...item, category: 'Other' }, { ...item, entryDate: '2026-02-28' },
    { ...item, entryDate: '2026-03-31', entryType: 'Income', tags: '__proto__', value: 92 },
  ], '2026-03-01', '2026-03-31', new Set(['Food']))
  assert.deepEqual(stats.monthlyData, [{ month: '2026-03', income: 92, expense: 16 }])
  assert.deepEqual(stats.topExpByTag, [{ name: 'local', total: 16 }])
  assert.deepEqual(stats.topIncByTag, [{ name: '__proto__', total: 92 }])
  assert.deepEqual(stats.topExpByCategory, [{ name: 'Food', total: 16 }])
})

test('Wallet aggregation carries forward balances and only compares complete benchmark values', () => {
  const base = { date: '2026-01-31', balance: 110, cumDeposit: 100, sp500: 0, nasdaq: 150 }
  const wallet = { walletId: 'A', walletName: 'First', isInvestment: true, returnRate: 10, series: [base] }
  const next = { ...base, date: '2026-02-28', balance: 130, nasdaq: null, sp500: 116 }
  const wallets = [wallet, { ...wallet, walletId: 'B', series: [next] }]
  const combined = aggregateAllWallets(wallets)
  assert.equal(combined.series[0].sp500, 0)
  assert.equal(combined.series[1].sp500, 116)
  assert.equal(combined.series[1].nasdaq, null)
  const profit = earningsPoint(combined.series[1])
  assert.equal(profit.earnings, 40)
  assert.equal(profit.sp500, -84)
  assert.equal(profit.nasdaq, null)
  assert.deepEqual(walletTotals(wallets), { balance: 240, deposits: 200, profit: 40, rate: 20 })
  assert.equal(walletTotals([]).rate, 0)
})

test('Quarterly sampling clamps dates to the last day of a shorter month', () => {
  const data = ['2026-01-31', '2026-04-30', '2026-07-31'].map(date => ({ date, balance: 0, cumDeposit: 0 }))
  assert.deepEqual(applyPeriodAgg(data, 'Quarterly'), data)
})

import { changeExclusions, playlistCandidates, trackKey } from '../src/pages/music-streaming/playlistTracks'
import type { AudioTrack } from '../src/pages/music-streaming/types'
import { releaseAudio, resetDeck } from '../src/pages/music-streaming/hooks/deckTransition'
import type { DeckNode } from '../src/pages/music-streaming/hooks/audioPlayerTypes'

test('Playlist filtering preserves alternate artists, partial genre matches and exclusions outside the view', () => {
  const common = {artist: '', album: '', relativePath: '/', fileSize: 1, format: 'mp3', hasTagMismatch: false}
  const tracks: AudioTrack[] = [
    {...common, id: 'file', filename: 'file.mp3', title: 'Track', metadataId: 'metadata', artists: ['Guest'], genre: 'Soft Rock'},
    {...common, id: 'other', filename: 'other.mp3', title: 'Guest', artists: [], genres: ['Folk']},
  ]
  const found = playlistCandidates(tracks, ' GUEST ', ['pop', 'rock'])
  assert.deepEqual(found.map(trackKey), ['metadata'])
  assert.deepEqual(playlistCandidates(tracks, '', []).map(trackKey), ['metadata', 'other'])
  const excluded = new Set(['other'])
  const both = changeExclusions(excluded, found, true)
  assert.deepEqual([...both], ['other', 'metadata'])
  assert.deepEqual([...changeExclusions(both, found, false)], ['other'])
  assert.deepEqual([...excluded], ['other'])
})

test('Interrupting a mix cancels ramps and releases the previous media source', () => {
  const calls: string[] = []
  const param = {
    cancelScheduledValues: (time: number) => calls.push('cancel ' + time),
    setValueAtTime: (value: number, time: number) => calls.push(value + ' at ' + time),
  }
  resetDeck({gain: {gain: param}, filter: {frequency: param}} as unknown as DeckNode, 0)
  releaseAudio({
    pause: () => calls.push('pause'), hasAttribute: () => true,
    removeAttribute: (key: string) => calls.push('remove ' + key), load: () => calls.push('load'),
  } as unknown as HTMLAudioElement)
  assert.deepEqual(calls, ['cancel 0', '1 at 0', 'cancel 0', '20 at 0', 'pause', 'remove src', 'load'])
})

import { interviewDraft, sessionWriter } from '../src/pages/interview/sessionWriter'

test('Interview completion waits for a pending autosave even when the autosave fails', async t => {
  const calls: string[] = []
  let reject!: () => void
  const pending = new Promise<never>((_, fail) => { reject = () => fail(new Error('Offline')) })
  t.mock.method(client, 'put', async (url: string, payload: { notes: string }) => {
    calls.push(url + ' ' + payload.notes)
    if (calls.length === 1) return pending
    return { data: payload }
  })
  const {save: write} = sessionWriter('id')
  const first = write({ notes: 'Draft' })
  const last = write({ notes: 'Latest', status: 'COMPLETED' })
  await Promise.resolve()
  assert.deepEqual(calls, ['/interview/sessions/id Draft'])
  reject()
  await assert.rejects(first, /Offline/)
  assert.equal((await last).data.status, 'COMPLETED')
  assert.deepEqual(calls, ['/interview/sessions/id Draft', '/interview/sessions/id Latest'])
})

test('A failed completion leaves autosave active and reads the latest questions and coding notes', async t => {
  const put = t.mock.method(client, 'put', async () => ({data: {status: 'IN_PROGRESS'}}))
  put.mock.mockImplementationOnce(async () => { throw new Error('Offline') })
  const writer = sessionWriter('example')
  let notes = 'Initial'
  const question = {id: 'q', score: 0, notes: '', answerStatus: 'NOT_ASKED'}
  const task = {id: 't', score: 0, notes: ''}
  const read = () => interviewDraft(notes, [question], [task])
  await assert.rejects(writer.save({...read(), status: 'COMPLETED'}), /Offline/)
  notes = 'Revised'
  question.notes = 'Answer checked'
  question.answerStatus = 'CORRECT'
  task.score = 3
  task.notes = 'Passed'
  await writer.autosave(read)
  assert.deepEqual(put.mock.calls[1].arguments[1], {
    notes: 'Revised', sessionQuestions: [question], sessionCodingTasks: [task],
  })
  question.score = 5
  await writer.save(read())
  assert.deepEqual(put.mock.calls[2].arguments[1], read())
  assert.equal(put.mock.calls[1].arguments[1].sessionQuestions[0].score, 0)
})

test('Autosave skips pending saves and successful completion without blocking later feedback', async t => {
  const put = t.mock.method(client, 'put', async () => ({data: {status: 'COMPLETED'}}))
  const writer = sessionWriter('example')
  const unexpected = () => assert.fail('Autosave should not read a draft now')
  const completing = writer.save({notes: 'Final', status: 'COMPLETED'})
  await writer.autosave(unexpected)
  await completing
  await writer.autosave(unexpected)
  await writer.save({feedback: 'Reviewed'})
  assert.deepEqual(put.mock.calls.map(call => call.arguments[1]), [
    {notes: 'Final', status: 'COMPLETED'}, {feedback: 'Reviewed'},
  ])
})

import { localDate } from '../src/utils/localDate'
import { newBudgetEntry, saveBudgetEntry } from '../src/pages/invest-track/budgetDraft'

test('Local calendar dates do not cross midnight when converted to input values', () => {
  assert.equal(localDate(new Date(2026, 0, 1, 0, 3)), '2026-01-01')
  assert.equal(localDate(new Date(2026, 2, 29, 23, 58)), '2026-03-29')
  assert.equal(localDate(new Date(2024, 1, 29)), '2024-02-29')
})

test('A fresh budget draft preserves zero and drops overrides from earlier presets', () => {
  const entry = newBudgetEntry({ value: 10, currency: 'EUR', entryDate: '2024-02-29', category: 'Learning' })
  const fresh = newBudgetEntry()
  assert.equal(entry.entryDate, '2024-02-29')
  assert.equal(entry.currency, 'EUR')
  assert.equal(fresh.entryDate, localDate())
  assert.equal(fresh.value, 0)
  assert.equal(fresh.currency, 'PLN')
  assert.equal(fresh.category, null)
  assert.equal(fresh.isRecurring, false)
})

test('Budget creates and edits keep their URL and only use multipart data with attachments', async t => {
  const post = t.mock.method(client, 'post', async () => ({ data: {} }))
  const put = t.mock.method(client, 'put', async () => ({ data: {} }))
  const draft = newBudgetEntry({ category: 'Food', name: 'Groceries' })
  const saved = { ...draft, id: 'existing' }
  const file = new File(['receipt'], 'receipt.txt')
  for (const entry of [draft, saved]) {
    await saveBudgetEntry(entry, [])
    await saveBudgetEntry(entry, [file])
  }
  for (const [mock, path, entry] of [
    [post.mock, '/invest-track/budget-entries', draft],
    [put.mock, '/invest-track/budget-entries/existing', saved],
  ] as const) {
    assert.equal(mock.calls.length, 2)
    assert.deepEqual(mock.calls[0].arguments, [path, entry])
    const [url, form] = mock.calls[1].arguments
    assert.equal(url, path)
    assert.ok(form instanceof FormData)
    assert.equal(await (form.get('entry') as Blob).text(), JSON.stringify(entry))
    assert.deepEqual(form.getAll('files').map(f => (f as File).name), ['receipt.txt'])
  }
})

import { evaluateSnapshotExpression } from '../src/pages/invest-track/snapshotExpressions'
import { Metric } from '../src/pages/invest-track/components/ValuationSummary'

test('Valuation amounts sort before pagination and never truncate the chart', () => {
  const values = [10, 1, 200, -2, 0].map((assetValue, i) => ({snapshotDate: '2026-01-0' + (i + 1), assetValue}))
  const order = {sortBy: 'assetValue', sortDir: 'asc', page: 1, pageSize: 2} as const
  const {rows, chronological} = snapshotDates(values, order)
  assert.deepEqual(rows.map(s => s.assetValue), [1, 10])
  assert.deepEqual(chronological, values)
  const wallets = values.map(({snapshotDate, assetValue}) => ({snapshotDate, monthlyEarnings: assetValue}))
  const last = snapshotDates(wallets, {...order, sortDir: 'desc', sortBy: 'monthlyEarnings', page: 2})
  assert.deepEqual(last.rows.map(s => s.monthlyEarnings), [-2])
})

test('Valuation arithmetic keeps zero and rejects invalid calculations', () => {
  assert.equal(evaluateSnapshotExpression('(20 + 30) * 2 - 100'), 0)
  assert.equal(evaluateSnapshotExpression('-50 + 10 / 2'), -45)
  assert.throws(() => evaluateSnapshotExpression('10 / (3 - 3)'), /Division by zero/)
  assert.throws(() => evaluateSnapshotExpression('10 +'), /valid arithmetic/)
})

test('Valuation metrics keep currency, percent signs and missing values distinct', () => {
  const metric = (value: number | null, currency = '%') =>
    renderToStaticMarkup(createElement(Metric, {label: 'Change', value, currency, signed: true}))
  assert.match(metric(0, 'USD'), /\+0\.00<hr\/>USD/)
  assert.match(metric(-1.75), /-1\.75%/)
  assert.match(metric(null), /—<\/span>/)
})

import { MemoryRouter } from 'react-router-dom'
import { ButtonLink } from '../src/components/ui/Button'
import { AssetCard } from '../src/pages/invest-track/AssetCard'
import { StreamingLoadError } from '../src/pages/streaming-platform/components/StreamingLoadError'
import { savePosterByUrl } from '../src/pages/streaming-platform/api'

test('Manual poster import sends one trimmed URL directly to the save endpoint and keeps search selections separate', async t => {
  const post = t.mock.method(client, 'post', async () => ({ data: {} }))
  const imageUrl = 'https://cdn.example.org/poster?id=42&size=full'
  const endpoint = '/streaming/admin/productions/Show%20%26%20Tell/poster/by-url'
  await savePosterByUrl('Show & Tell', `  ${imageUrl}  `, true, 'manual')
  assert.deepEqual(post.mock.calls.map(call => call.arguments), [
    [endpoint, { imageUrl, replaceExisting: true, manual: true }],
  ])
  await savePosterByUrl('Show & Tell', imageUrl, false)
  assert.deepEqual(post.mock.calls[1].arguments, [endpoint, { imageUrl, replaceExisting: false }])
})

test('Streaming failures offer retry and an explicit route back to the library or series', () => {
  for (const [production, path] of [[undefined, '/streaming'], ['Show 2026', '/streaming/production/Show%202026']]) {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(StreamingLoadError, { production, onRetry: () => {} })))
    assert.match(html, /role="alert"/)
    assert.match(html, /Retry/)
    assert.ok(html.includes(`href="${path}"`))
  }
})

test('Each asset card has a separate new-tab link to its own detail route', () => {
  for (const route of ['wallets', 'real-estate', 'vehicle', 'valuable']) {
    const to = '/invest-track/' + route + '/item-42'
    const html = renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(AssetCard, { to, icon: null, title: 'Family fund', value: '100 PLN', trend: 0 })))
    assert.match(html, /<button\b.*Family fund.*<\/button><a /)
    assert.equal(html.match(/<a /g)?.length, 1)
    assert.ok(html.includes(`href="${to}"`))
    assert.match(html, /target="_blank"/)
    assert.match(html, /rel="noopener noreferrer"/)
    assert.match(html, /aria-label="Open Family fund in a new tab"/)
  }
})

test('Asset creation tiles have only the add action', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(AssetCard, { onAdd: () => {}, icon: null, title: 'New Wallet' })))
  assert.match(html, /<button\b.*New Wallet/)
  assert.doesNotMatch(html, /<a |target="_blank"/)
})

test('Navigation actions use shared button styles and preserve history anchors', () => {
  const to = '/cook-book/history?date=2026-01-03#session'
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ButtonLink, { to }, 'History')))
  assert.match(html, /<a class="[^"]*btn[^"]*secondary[^"]*md/)
  assert.ok(html.includes(`href="${to}"`))
})

import { ChoiceButtons } from '../src/components/ui/ChoiceButtons'

test('Meal selectors expose two choices and one active mode', () => {
  const html = renderToStaticMarkup(createElement(ChoiceButtons, {
    label: 'Meal entry', selected: 'quick', onChange: () => {},
    options: [['ingredient', 'From Ingredient'], ['quick', 'Quick Entry']],
  }))
  assert.match(html, /role="group" aria-label="Meal entry"/)
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1)
  assert.match(html, /aria-pressed="true">Quick Entry/)
})

import { uploadBatch } from '../src/pages/photo-library/uploads'
import { photoFormats } from '../src/pages/photo-library/api'

test('Photo batches keep per-file failures, album tags and verified uploads', async () => {
  const files = ['first.HEIF', 'unknown.dat', 'missing.NEF', 'last.TiF'].map(name => ({ name } as File))
  const album = { id: 'a', name: 'Trip', photoCount: 0, createdAt: '2026-01-01T00:00:00' }
  const results = await uploadBatch(files, album, () => {}, async (file, folder, tags) => {
    assert.equal(folder, 'Trip')
    assert.deepEqual(tags, ['Trip'])
    if (file.name === 'unknown.dat') throw { isAxiosError: true, response: { data: { message: 'Unsupported format' } } }
    return { data: file.name === 'missing.NEF' ? null : { id: file.name } }
  })
  assert.equal(results.length, 4)
  assert.equal(results[1].error, 'Unsupported format')
  assert.match(results[2].error!, /Indexing was not confirmed/)
  assert.deepEqual(results.filter(r => !r.error).map(r => r.name), ['first.HEIF', 'last.TiF'])
})

test('Photo selectors derive the exact extensions from the backend', async t => {
  const get = t.mock.method(client, 'get', () => Promise.resolve({ data: ['heif', 'tif', 'dng', 'm2ts'] }))
  assert.equal(await photoFormats(), '.heif,.tif,.dng,.m2ts')
  assert.equal(get.mock.calls[0].arguments[0], '/photos/formats')
})

import { groupAssets } from '../src/pages/invest-track/assetGroups'

test('Asset dividers follow filter order and preserve the original order within each type', () => {
  const rows = [
    { type: 'INVESTMENT_FUND', id: 1 }, { type: 'CASH', id: 3 },
    { type: 'BONDS', id: 4 }, { type: 'CASH', id: 2 },
  ]
  const grouped = (hidden: string[]) => groupAssets(rows, row => row.type, new Set(hidden))
  const { options, groups } = grouped([])
  assert.deepEqual(options, ['BONDS', 'CASH', 'INVESTMENT_FUND'])
  assert.deepEqual(groups.map(g => g.label), ['Bonds', 'Cash', 'Investment Fund'])
  assert.deepEqual(groups[1].items.map(row => row.id), [3, 2])
  const filtered = grouped(['CASH'])
  assert.deepEqual(filtered.options, options)
  assert.deepEqual(filtered.groups.flatMap(g => g.items.map(row => row.id)), [4, 1])
  assert.deepEqual(grouped(options).groups, [])
})

test('Untyped assets remain visible without adding a blank filter', () => {
  const { options, groups } = groupAssets(['House', ''], value => value, new Set(['House']))
  assert.deepEqual(options, ['House'])
  assert.deepEqual(groups, [{ type: '', label: 'Uncategorized', items: [''] }])
})

import { AssetAmounts, FilteredAssetTotal } from '../src/pages/invest-track/components/FilteredAssetTotal'

test('Asset dividers and visible total use the same currency sums and formatting', () => {
  const rows = [
    { type: 'CASH', currentValue: 1250.25, currency: ' eur ' },
    { type: 'CASH', currentValue: -50, currency: 'EUR' },
    { type: 'CASH', currentValue: 900, currency: 'USD' },
    { type: 'CASH', currentValue: 123456789.5 },
    { type: 'BONDS', currentValue: 300, currency: 'EUR' },
  ]
  const { groups } = groupAssets(rows, row => row.type, new Set(['BONDS']))
  const items = groups[0].items
  const amounts = renderToStaticMarkup(createElement(AssetAmounts, { items }))
  const footer = renderToStaticMarkup(createElement(FilteredAssetTotal, { items }))
  assert.ok(footer.includes(amounts))
  assert.equal(amounts.match(/data-currency=/g)?.length, 3)
  for (const [currency, value] of [['EUR', 1200.25], ['PLN', 123456789.5], ['USD', 900]] as const) {
    const expected = new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value)
    assert.ok(amounts.includes(expected))
  }
  assert.ok(amounts.indexOf('EUR') < amounts.indexOf('PLN') && amounts.indexOf('PLN') < amounts.indexOf('USD'))
})

test('Empty asset totals default to PLN and null values keep their own currency', () => {
  const empty = renderToStaticMarkup(createElement(FilteredAssetTotal, { items: [] }))
  assert.match(empty, /data-currency="PLN"/)
  const zero = renderToStaticMarkup(createElement(AssetAmounts, { items: [{ currentValue: null, currency: 'USD' }] }))
  assert.match(zero, /data-currency="USD"/)
  assert.ok(zero.includes(new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(0)))
})

import { deleteBudgetEntries } from '../src/pages/invest-track/deleteBudgetEntries'

test('Budget deletion checks every entry and warns about permanent file loss before any write', async t => {
  const events: string[] = []
  t.mock.method(budgetEntriesApi, 'getAttachments', async (id: string) => {
    events.push('read ' + id)
    return {data: {attachments: id === 'empty' ? [] : [{id}]}}
  })
  t.mock.method(budgetEntriesApi, 'delete', async (id: string) => { events.push('delete ' + id) })
  const ids = ['empty', 'receipt', 'invoice']
  assert.equal(await deleteBudgetEntries(ids, message => {
    assert.match(message, /3 selected budget entries/)
    assert.match(message, /permanently delete 2 attachments/)
    return false
  }), 0)
  assert.deepEqual(events, ['read empty', 'read receipt', 'read invoice'])
  events.length = 0
  assert.equal(await deleteBudgetEntries(['receipt'], message => {
    assert.match(message, /permanently delete 1 attachment\./)
    events.push('confirmed')
    return true
  }), 1)
  assert.deepEqual(events, ['read receipt', 'confirmed', 'delete receipt'])
  assert.equal(await deleteBudgetEntries(['empty'], message => {
    assert.equal(message, 'Delete 1 selected budget entry?')
    return true
  }), 1)
})

test('Budget attachment lookup failure prevents deleting even the already checked entries', async t => {
  t.mock.method(budgetEntriesApi, 'getAttachments', async (id: string) => {
    if (id === 'missing') throw Error('Unavailable')
    return {data: {attachments: []}}
  })
  const remove = t.mock.method(budgetEntriesApi, 'delete', async () => {})
  const confirm = t.mock.fn(() => true)
  await assert.rejects(deleteBudgetEntries(['first', 'missing'], confirm), /Unavailable/)
  assert.equal(remove.mock.callCount(), 0)
  assert.equal(confirm.mock.callCount(), 0)
})

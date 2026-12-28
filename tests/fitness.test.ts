import { activityPreview, validManualKcal } from '../src/pages/cook-book/fitness/activityReview'
import { recoverySeries } from '../src/pages/cook-book/fitness/recovery'
import { acknowledge, enqueue, hydrate, rebase } from '../src/pages/cook-book/fitness/sync'
import { currentSection, sections } from '../src/pages/cook-book/fitness/navigation'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from '../src/pages/cook-book/fitness/model'
test('exercise filters and immutable archive', () => {
  const x = m.starters[0]
  assert.ok(m.matches(x, 'BEN', 'Barbell', 'Chest'))
  assert.ok(!m.matches(x, '', '', '', true))
  assert.ok(!m.matches(m.upsert(m.starters, { ...x, archived: true })[0]))
  assert.ok(!x.archived)
})
test('Plan rotation and rest days', () => {
  const p = { ...m.plan(), days: [m.day(), m.day('Rest')], weekly: true, date: '2026-12-29' }
  assert.equal(m.advance(m.advance(p)).date, '2027-01-05')
  assert.equal(m.move(p.days, 0, 1)[0].name, 'Rest')
})
test('Rebasing an offline edit preserves other records', () => {
  const pending = enqueue(hydrate({ data: m.initial, revision: 0 }), { plans: [m.plan()] })
  const remote = { data: { ...m.initial, goals: [m.goal()] }, revision: 1 }
  const merged = rebase(remote, pending.queue)
  assert.deepEqual(merged.data.goals, remote.data.goals)
  assert.deepEqual(merged.data.plans, pending.data.plans)
  assert.equal(merged.queue[0].operation, pending.queue[0].operation)
})
test('Log and correct a mobile set', () => {
  const w = m.start({ name: 'A', items: [m.target(m.starters[0])] })
  const r = { id: 'a', kg: 52.5, reps: 9, seconds: 0, effort: 'Hard' }
  const log = m.record(m.record(w, r), { ...r, reps: 8 })
  assert.deepEqual(log.items[0].sets, [{ ...r, reps: 8 }])
  assert.equal(w.items[0].sets.length, 0)
})
test('Rest timer uses a wall clock deadline', () => {
  assert.equal(m.remaining(90000, 500), 90)
  assert.equal(m.remaining(90000, 120000), 0)
})
test('Diet applies workout credit only once', () => {
  assert.equal(2000 + m.activityCredit(null, 'Manual', 400, 75) - 1500, 800)
  assert.equal(m.activityCredit(0, 'Manual', 400, 75), 0)
  assert.equal(m.activityCredit(50, 'Separate', 400, 0), 0)
})
test('Filter history and preserve templates', () => {
  const d = m.day()
  const w = m.start(d, 'Plan')
  assert.equal(m.history([w], w.date, w.date, '', 'Plan').length, 1)
  assert.equal(m.history([w], w.date, w.date, 'bench', '').length, 0)
  assert.notEqual(m.start(w).id, w.id)
})
test('Exclude warmups from records and volume', () => {
  let w = m.start({ name: 'A', items: [m.target(m.starters[0])] })
  const r = { kg: 50, reps: 10, id: 'one', seconds: 0, effort: '' }
  w = m.record(m.record(w, r), { ...r, id: 'two', kind: 'Warm-up', kg: 60 })
  const stats = m.stats([w], m.starters[0], 10, 50)
  assert.equal(stats.records[0].best, 50)
  assert.equal(stats.points[0].volume, 500)
})
test('Check-in preserves zero and optional fields', () => {
  const c = m.check('2026-12-01')
  assert.ok(m.validCheck({ ...c, soreness: '0' }))
  assert.ok(!m.validCheck({ ...c, sleep: '25' }))
})
test('Alternate supersets and rest after each round', () => {
  let w = m.start({ name: 'A', items: m.starters.slice(0, 2).map((x) => ({ ...m.target(x), group: 'A' })) })
  for (let i = 0; i < 6; i++) {
    w = m.record(w, { id: String(i), effort: 'RIR 2', kg: 40, reps: 9, seconds: 0 })
    assert.equal(w.deadline > 0, i % 2 === 1)
  }
  assert.deepEqual(
    w.items.map((v) => v.sets.length),
    [3, 3],
  )
  assert.equal(m.record(w, w.items[1].sets[0]).items[1].sets.length, 3)
})
test('Progress only after complete comparable sets', () => {
  const t = { ...m.target(m.starters[0]), increment: 2.5 }
  const r = { kg: 50, reps: 10, id: 'one', seconds: 0, effort: 'Hard' }
  assert.equal(m.progression(t, [r, r, r])?.kg, 52.5)
  assert.equal(m.progression(t, [r, r, { ...r, reps: 8 }])?.kg, 50)
  assert.equal(m.progression(t, [r, r, { ...r, effort: 'RPE 8' }]), undefined)
})
test('Calculate speed only with distance and time', () => {
  const r = { kg: 0, reps: 0, id: 'a', effort: '', km: 5, seconds: 1800 }
  assert.equal(m.speed(r), '10.0 km/h')
  assert.equal(m.speed({ ...r, seconds: 0 }), '')
})
test('Validate weight direction and one active goal', () => {
  const a = { ...m.goal(), base: '85', target: '78' }
  assert.ok(m.validGoal(a))
  const b = { ...m.goal(), base: '65', target: '70', direction: 'Gain weight' }
  assert.ok(m.validGoal(b))
  assert.equal(m.updateGoals([a], b)[0].status, 'Paused')
  assert.ok(!m.validGoal({ ...b, target: '60' }))
  assert.ok(m.validGoal({ ...b, direction: 'Maintain weight', upper: '71' }))
})
test('Show correct gain loss and maintenance progress', () => {
  const a = { ...m.goal(), base: '85', target: '75' }
  assert.deepEqual(m.goalProgress(a, 81), { percent: 40, remaining: 6, reached: false })
  assert.equal(m.goalProgress({ ...a, base: '65', target: '70', direction: 'Gain weight' }, 67).percent, 40)
  assert.equal(m.goalProgress(a, 74).remaining, 0)
  assert.equal(m.goalProgress({ ...a, direction: 'Maintain weight', upper: '78' }, 77).reached, true)
})
test('Keep Body and Health routes accessible', () => {
  assert.equal(sections[currentSection('/cook-book/recipes/42')].name, 'Nutrition')
  assert.equal(sections[currentSection('/cook-book/workouts')].name, 'Fitness')
  assert.equal(new Set(sections.flatMap((g) => g.links.map((x) => x[0]))).size, 13)
})

test('A new account starts with an empty queue and sends only the first edit', () => {
  const cache = hydrate({ revision: -1, data: {} })
  assert.deepEqual(cache.queue, [])
  assert.deepEqual(cache.data, m.initial)
  const custom = m.exercise('Cable row')
  const pending = enqueue(cache, { exercises: [...cache.data.exercises, custom] })
  assert.deepEqual(pending.queue[0].changes, { exercises: [custom] })
  const saved = acknowledge(pending, { operation: pending.queue[0].operation, revision: 0 })
  assert.equal(saved.revision, 0)
  assert.deepEqual(saved.queue, [])
})
test('Only the active session is sent when recording a set', () => {
  const draft = m.start({ name: 'A', items: [m.target(m.starters[0])] })
  const base = hydrate({
    revision: 2,
    data: { ...m.initial, sessions: [{ ...draft, id: crypto.randomUUID(), ended: 1 }] },
  })
  const first = enqueue(base, { draft })
  const second = enqueue(first, { draft: { ...draft, notes: 'edit' } })
  const third = enqueue(second, { draft: { ...draft, notes: 'corrected' } })
  assert.equal(third.queue.length, 2)
  assert.deepEqual(Object.keys(first.queue[0].changes), ['draft'])
  assert.equal(third.queue[0].operation, first.queue[0].operation)
  assert.equal(third.queue[1].changes.draft?.notes, 'corrected')
  const synced = acknowledge(third, { revision: 3, operation: first.queue[0].operation })
  assert.equal(synced.revision, 3)
  assert.equal(synced.queue.length, 1)
  assert.throws(() => acknowledge(synced, { revision: 3, operation: first.queue[0].operation }))
})
test('Finishing offline is atomic and survives a reload and rebase', () => {
  const w = m.start(m.day())
  const base = hydrate({ revision: 2, data: { ...m.initial, draft: w } })
  const completed = { ...w, ended: Date.now() }
  const pending = enqueue(base, { draft: null, sessions: [completed] })
  const cached = hydrate(JSON.parse(JSON.stringify(pending)))
  const server = { revision: 3, data: { ...base.data, checks: [m.check('2026-01-01')] } }
  const merged = rebase(server, cached.queue)
  assert.equal(merged.data.draft, null)
  assert.equal(merged.data.checks.length, 1)
  assert.equal(merged.data.sessions[0].id, w.id)
  assert.deepEqual(enqueue(merged, { sessions: [] }).queue[1].changes.deletedSessions, [w.id])
})
test('Start on the selected Diet date and keep the original plan isolated', () => {
  const template = {
    ...m.plan(),
    name: 'A',
    date: '2026-03-29',
    days: [{ name: 'Upper', items: [m.target(m.starters[0])] }, m.day('Rest')],
  }
  const w = m.sessionForPlan(template, 0, template.date)!
  assert.equal(w.date, '2026-03-29')
  assert.equal(w.planId, template.id)
  assert.equal(m.sessionForPlan(template, 1), null)
  const first = m.record(w, { id: 'set', kg: 45, reps: 9, seconds: 0, effort: 'Hard' })
  assert.equal(template.days[0].items[0].kg, 0)
  assert.equal(first.items[0].sets.length, 1)
  assert.equal(m.history([first], w.date, w.date, '', template.id).length, 1)
  assert.equal(m.scheduled(template, '2026-03-30').name, 'Rest')
})
test('Undo after automatic advance restores the right exercise and clears the deadline', () => {
  const w = m.start({ name: 'A', items: m.starters.slice(0, 2).map((x) => ({ ...m.target(x), count: 1 })) })
  const logged = m.record(w, { id: 'set', kg: 45, reps: 10, seconds: 0, effort: 'Hard' })
  assert.equal(logged.index, 1)
  assert.ok(logged.deadline > 0)
  const undo = m.undoSet(JSON.parse(JSON.stringify(logged)))
  assert.equal(undo.index, 0)
  assert.equal(undo.deadline, 0)
  assert.equal(undo.items[0].sets.length, 0)
})
test('A skipped movement does not hold up the round or disable rest', () => {
  const w = m.start({
    name: 'A',
    items: m.starters.slice(0, 2).map((x) => ({ ...m.target(x), group: 'pair' })),
  })
  w.items[1].skipped = true
  const r = { id: 'a', kg: 40, seconds: 0, reps: 8, effort: 'RPE 8' }
  const log = m.record(w, r)
  assert.ok(log.deadline > 0)
  assert.equal(log.index, 0)
  assert.equal(m.record(log, { ...r, reps: 9 }).deadline, log.deadline)
  assert.equal(m.record({ ...w, autoRest: false }, r).deadline, 0)
})
test('Keep ties and link to individual source sets after an exercise changes mode', () => {
  const w = m.start({ name: 'A', items: [m.target(m.starters[0])] })
  const r = { id: 'a', kg: 42.5, reps: 8, seconds: 0, effort: 'Easy' }
  const log = { ...m.record(m.record(w, r), { ...r, id: 'b' }), ended: 1 }
  const alternate = { ...m.starters[0], mode: 'Assisted kg' }
  const journal = { ...m.initial, exercises: [alternate], sessions: [log] }
  const results = m.stats([log], m.starters[0], 8, 42.5)
  assert.equal(results.records.length, 2)
  assert.notEqual(results.records[0].anchor, results.records[1].anchor)
  assert.equal(m.stats([log], alternate, 8, 42.5).records.length, 0)
  assert.equal(m.comparableExercises(journal).filter((v) => v.x.id === alternate.id).length, 2)
})
test('Only completed comparable routes and prior sessions are suggested', () => {
  const run = m.starters.find((x) => x.name === 'Running')!
  const w = m.start({ name: 'Run', items: [m.target(run)] })
  const done = {
    ...m.record(w, { id: 'r', seconds: 1200, reps: 0, kg: 0, km: 3, route: 'Park', effort: '' }),
    ended: 1,
    date: '2026-08-03',
  }
  assert.deepEqual(m.routes([done, done], run), ['Park'])
  assert.deepEqual(m.routes([done], m.starters[0]), [])
  assert.deepEqual(m.previous([done], run, '2026-08-02'), [])
  assert.equal(m.previous([done], run, '2026-08-04')[0].route, 'Park')
})
test('Diet credits follow multiple workouts, a meal, deletion and manual override', () => {
  const a = { ...m.start(m.day()), kcal: '300', ended: 1 }
  const b = { ...m.start(m.day()), kcal: '100', ended: 1 }
  const credit = m.activityCredit(null, 'Manual', m.burned([a, b, { ...b, ended: 0 }], a.date), 75)
  assert.equal(2000 + credit - 1500, 800)
  assert.equal(2000 + credit - 1700, 600)
  assert.equal(2000 + m.activityCredit(null, 'Manual', m.burned([a], a.date), 75) - 1700, 525)
  assert.equal(m.activityCredit(600, 'Manual', 400, 50), 300)
  assert.equal(m.activityCredit(600, 'Workouts', 400, 50), 200)
})
test('Recovery includes training-only days and distinguishes missing measurements', () => {
  const c = { ...m.check('2026-01-01'), soreness: '0' }
  const w = { ...m.start(m.day()), ended: 1, date: '2026-01-02' }
  const rows = recoverySeries([c], [w], '2026-01-01', '2026-01-02')
  assert.equal(rows.length, 2)
  assert.equal(rows[0].soreness, '0')
  assert.equal(rows[1].soreness, '')
  assert.equal(rows[1].training, 1)
})

test('A 153 kcal walk entered by hand and logged later counts only once', () => {
  const day = {
    targetKcal: 2000,
    totalKcal: 1500,
    activityKcalPercent: 100,
    activityKcal: 153,
    activitySource: 'Manual',
  }
  assert.equal(activityPreview(day, 0, null).remaining, 500)
  assert.equal(activityPreview(day, 0, 153, 'Manual').remaining, 653)
  assert.equal(activityPreview(day, 153, 153, 'Manual').remaining, 653)
  assert.equal(activityPreview(day, 153, null).remaining, 653)
  assert.equal(activityPreview(day, 180, 153, 'Manual').remaining, 653)
  assert.equal(activityPreview(day, 180, null).remaining, 680)
  assert.equal(activityPreview(day, 180, 165, 'Manual').remaining, 665)
  assert.equal(activityPreview(day, 180, 0, 'Manual').remaining, 500)
})

test('Activity comparison uses each source and percentage once, including zero and missing targets', () => {
  const day = { targetKcal: 2000, totalKcal: 2400, activityKcalPercent: 75, activityKcal: 100 }
  assert.deepEqual(activityPreview(day, 400, 100, 'Manual'), {
    total: 100,
    credit: 75,
    target: 2075,
    remaining: -325,
  })
  assert.deepEqual(activityPreview(day, 400, 100, 'Workouts'), {
    total: 400,
    credit: 300,
    target: 2300,
    remaining: -100,
  })
  assert.deepEqual(activityPreview(day, 400, 100, 'Separate'), {
    total: 500,
    credit: 375,
    target: 2375,
    remaining: -25,
  })
  assert.equal(activityPreview({ ...day, activityKcalPercent: 0 }, 400, null).credit, 0)
  assert.equal(activityPreview({ ...day, targetKcal: null }, 400, null).remaining, null)
})

test('Manual calories accept zero and reject missing, negative and fractional values', () => {
  for (const value of ['0', '153']) assert.equal(validManualKcal(value), true)
  for (const value of ['', ' ', '-1', '12.5', 'Infinity', '2147483648'])
    assert.equal(validManualKcal(value), false)
})

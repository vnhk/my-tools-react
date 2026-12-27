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

import { acknowledge, enqueue, hydrate, rebase } from '../src/pages/cook-book/fitness/sync'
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

import { activityPreview, validManualKcal } from '../src/pages/cook-book/fitness/activityReview'
import { recoverySeries } from '../src/pages/cook-book/fitness/recovery'
import { acknowledge, enqueue, hydrate, rebase } from '../src/pages/cook-book/fitness/sync'
import { currentSection, sections } from '../src/pages/cook-book/fitness/navigation'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as dto from '../src/pages/cook-book/fitness/records'
import * as m from '../src/pages/cook-book/fitness/model'
const starters = [
  m.exercise('Bench press', 'Chest', 'Barbell', m.modes[0], 'bench'),
  m.exercise('Squat', 'Legs', 'Barbell', m.modes[0], 'squat'),
  m.exercise('Deadlift', 'Back', 'Barbell', m.modes[0], 'deadlift'),
  m.exercise('Push-up', 'Chest', 'Bodyweight', 'Reps', 'push'),
  m.exercise('Pull-up', 'Back', 'Bar', 'Added kg', 'pull'),
  ...['Running', 'Cycling', 'Walking', 'Mobility'].map((name) =>
    m.exercise(name, 'Full body', 'Outdoor', 'Cardio', 'cardio-' + name),
  ),
  m.exercise('Plank', 'Core', 'Bodyweight', 'Duration', 'plank'),
]
test('exercise filters and immutable archive', () => {
  const x = starters[0]
  assert.ok(m.matches(x, 'BEN', 'Barbell', 'Chest'))
  assert.ok(!m.matches(x, '', '', '', true))
  assert.ok(!m.matches(m.upsert(starters, { ...x, archived: true })[0]))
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
  const w = m.start({ name: 'A', items: [m.target(starters[0])] })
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
  let w = m.start({ name: 'A', items: [m.target(starters[0])] })
  const r = { kg: 50, reps: 10, id: 'one', seconds: 0, effort: '' }
  w = m.record(m.record(w, r), { ...r, id: 'two', kind: 'Warm-up', kg: 60 })
  const stats = m.stats([w], starters[0], 10, 50)
  assert.equal(stats.records[0].best, 50)
  assert.equal(stats.points[0].volume, 500)
})
test('Check-in preserves zero and optional fields', () => {
  const c = m.check('2026-12-01')
  assert.ok(m.validCheck({ ...c, soreness: '0' }))
  assert.ok(!m.validCheck({ ...c, sleep: '25' }))
})
test('Keep template groups on the plan and use ordinary rest in the workout', () => {
  let w = m.start({ name: 'A', items: starters.slice(0, 2).map((x) => ({ ...m.target(x), group: 'A' })) })
  for (let i = 0; i < 6; i++) {
    w = m.record(w, { id: String(i), effort: 'RIR 2', kg: 40, reps: 9, seconds: 0 })
    assert.ok(w.deadline > 0)
    assert.equal(w.index, i < 2 ? 0 : 1)
  }
  assert.deepEqual(
    w.items.map((v) => v.sets.length),
    [3, 3],
  )
  assert.equal(m.record(w, w.items[1].sets[0]).items[1].sets.length, 3)
})
test('Progress only after complete comparable sets', () => {
  const t = { ...m.target(starters[0]), increment: 2.5 }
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
  assert.equal(pending.queue[0].resource, 'exercises')
  assert.deepEqual(pending.queue[0].value, custom)
  const saved = acknowledge(pending, pending.queue[0].operation)
  assert.equal(saved.revision, 0)
  assert.deepEqual(saved.queue, [])
})
test('Only the active session is sent when recording a set', () => {
  const draft = m.start({ name: 'A', items: [m.target(starters[0])] })
  const base = hydrate({
    revision: 2,
    data: { ...m.initial, sessions: [{ ...draft, id: crypto.randomUUID(), ended: 1 }] },
  })
  const first = enqueue(base, { draft })
  const second = enqueue(first, { draft: { ...draft, notes: 'edit' } })
  const third = enqueue(second, { draft: { ...draft, notes: 'corrected' } })
  assert.equal(third.queue.length, 2)
  assert.equal(first.queue[0].resource, 'workouts')
  assert.deepEqual(first.queue[0].value, draft)
  assert.equal(third.queue[0].operation, first.queue[0].operation)
  assert.deepEqual(third.queue[1].value, { ...draft, notes: 'corrected' })
  const synced = acknowledge(third, first.queue[0].operation)
  assert.equal(synced.revision, 3)
  assert.equal(synced.queue.length, 1)
  assert.throws(() => acknowledge(synced, first.queue[0].operation))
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
  assert.equal(merged.queue.length, 1)
  const removal = enqueue(merged, { sessions: [] }).queue[1]
  assert.equal(removal.id, w.id)
  assert.equal(removal.value, null)
})
test('Start on the selected Diet date and keep the original plan isolated', () => {
  const template = {
    ...m.plan(),
    name: 'A',
    date: '2026-03-29',
    days: [{ ...m.day('Upper'), items: [m.target(starters[0])] }, m.day('Rest')],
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
  const w = m.start({ name: 'A', items: starters.slice(0, 2).map((x) => ({ ...m.target(x), count: 1 })) })
  const logged = m.record(w, { id: 'set', kg: 45, reps: 10, seconds: 0, effort: 'Hard' })
  assert.equal(logged.index, 1)
  assert.ok(logged.deadline > 0)
  const undo = m.undoSet(JSON.parse(JSON.stringify(logged)))
  assert.equal(undo.index, 0)
  assert.equal(undo.deadline, 0)
  assert.equal(undo.items[0].sets.length, 0)
})
test('Effort adjusts only the current rest, even after advancing to the next exercise', t => {
  const now = 1700000000000
  t.mock.method(Date, 'now', () => now)
  const w = m.start({ name: 'Push', items: [
    { ...m.target(starters[0]), count: 1, rest: 90 },
    { ...m.target(starters[1]), rest: 180 },
  ] })
  const set = { id: 'one', kg: 40, reps: 8, seconds: 0, effort: '' }
  assert.equal(m.restartSeconds(w), 90)
  for (const [effort, seconds] of [
    ['Easy', 75], ['Just right', 90], ['Hard', 105], ['Failure', 120], ['', 90], ['RPE 8', 90],
  ] as const) {
    const logged = m.record(w, { ...set, effort })
    assert.equal(logged.index, 1)
    assert.equal(logged.deadline, now + seconds * 1000)
    assert.equal(m.restartSeconds(logged), seconds)
    assert.equal(logged.items[0].rest, 90)
    assert.equal(m.record(logged, { ...set, id: 'two' }).deadline, now + 180000)
  }
  const warmup = m.record(w, { ...set, effort: 'Failure', kind: 'Warm-up' })
  assert.equal(warmup.index, 0)
  assert.equal(warmup.deadline, now + 90000)
  assert.equal(m.restartSeconds(warmup), 90)
})

test('Rest honors zero, short intervals, manual start and corrections without restarting the countdown', () => {
  const w = m.start({ name: 'Push', items: [m.target(starters[0])] })
  const set = { id: 'one', kg: 40, reps: 8, seconds: 0, effort: 'Hard' }
  const manual = m.record({ ...w, autoRest: false }, set)
  assert.equal(manual.deadline, 0)
  assert.equal(m.restartSeconds(manual), 105)
  const adjusted = { ...m.record(w, set), deadline: Date.now() + 12000 }
  const corrected = m.record(adjusted, { ...set, effort: 'Failure' })
  assert.equal(corrected.deadline, adjusted.deadline)
  assert.equal(m.restartSeconds(corrected), 120)
  assert.equal(m.restSeconds(10, 'Easy'), 5)
  assert.equal(m.restSeconds(1, 'Easy'), 1)
  w.items[0].rest = 0
  for (const effort of m.efforts) {
    const logged = m.record(w, { ...set, effort })
    assert.equal(logged.deadline, 0)
    assert.equal(m.restartSeconds(logged), 0)
  }
})

test('A skipped movement does not hold up the round or disable rest', () => {
  const w = m.start({
    name: 'A',
    items: starters.slice(0, 2).map((x) => ({ ...m.target(x), group: 'pair' })),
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
  const w = m.start({ name: 'A', items: [m.target(starters[0])] })
  const r = { id: 'a', kg: 42.5, reps: 8, seconds: 0, effort: 'Easy' }
  const log = { ...m.record(m.record(w, r), { ...r, id: 'b' }), ended: 1 }
  const alternate = { ...starters[0], mode: 'Assisted kg' }
  const data = { ...m.initial, exercises: [alternate], sessions: [log] }
  const results = m.stats([log], starters[0], 8, 42.5)
  assert.equal(results.records.length, 2)
  assert.notEqual(results.records[0].anchor, results.records[1].anchor)
  assert.equal(m.stats([log], alternate, 8, 42.5).records.length, 0)
  assert.equal(m.comparableExercises(data).filter((v) => v.x.id === alternate.id).length, 2)
})
test('Only completed comparable routes and prior sessions are suggested', () => {
  const run = starters.find((x) => x.name === 'Running')!
  const w = m.start({ name: 'Run', items: [m.target(run)] })
  const done = {
    ...m.record(w, { id: 'r', seconds: 1200, reps: 0, kg: 0, km: 3, route: 'Park', effort: '' }),
    ended: 1,
    date: '2026-08-03',
  }
  assert.deepEqual(m.routes([done, done], run), ['Park'])
  assert.deepEqual(m.routes([done], starters[0]), [])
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
test('The previous operation belongs to one resource and a retried write keeps its ID', () => {
  const x = m.exercise('Cable row')
  const plan = { ...m.plan(), name: 'Pull', days: [{ ...m.day(), items: [m.target(x)] }] }
  const cache = enqueue(hydrate({ data: {}, revision: 0 }), {
    exercises: [x],
    plans: [plan],
    activePlan: plan.id,
    draft: m.sessionForPlan(plan),
  })
  assert.deepEqual(
    cache.queue.map((op) => op.resource),
    ['exercises', 'training-plans', 'workouts'],
  )
  const restored = hydrate(JSON.parse(JSON.stringify(cache)))
  assert.deepEqual(
    restored.queue.map((op) => op.operation),
    cache.queue.map((op) => op.operation),
  )
  const next = acknowledge(restored, cache.queue[0].operation)
  assert.deepEqual(next.versions, { ['exercises/' + x.id]: cache.queue[0].operation })
})
test('Switching active records refreshes both version tokens in one write', () => {
  const a = m.plan(),
    b = m.plan()
  const pending = enqueue(hydrate({ data: { plans: [a, b], activePlan: a.id }, revision: 0 }), {
    activePlan: b.id,
  })
  assert.equal(pending.queue.length, 1)
  const saved = acknowledge(pending, pending.queue[0].operation)
  assert.equal(saved.versions['training-plans/' + a.id], pending.queue[0].operation)
  assert.equal(saved.versions['training-plans/' + b.id], pending.queue[0].operation)
  const g = m.goal(),
    h = m.goal()
  const edited = enqueue(hydrate({ data: { goals: [g] }, revision: 0 }), { goals: m.updateGoals([g], h) })
  assert.equal(edited.queue.length, 1)
  assert.equal(edited.queue[0].deactivates, g.id)
})
test('An offline draft or discard cannot replace a completed workout on another device', () => {
  const w = m.start(m.day())
  const base = hydrate({ revision: 1, data: { draft: w } })
  const remote = { revision: 2, data: { sessions: [{ ...w, ended: Date.now() }] } }
  for (const draft of [w, null])
    assert.throws(() => rebase(remote, enqueue(base, { draft }).queue), /already finished/)
})
test('Copies have new child IDs while plan edits retain the exercise reference', () => {
  const x = m.exercise('Bench')
  const p = { ...m.plan(), days: [{ ...m.day(), items: [m.target(x)] }] }
  const copy = m.copyPlan(p)
  assert.notEqual(copy.days[0].id, p.days[0].id)
  assert.notEqual(copy.days[0].items[0].id, p.days[0].items[0].id)
  const row = dto.planRecord(p, true)
  assert.equal(row.days[0].items[0].exerciseId, x.id)
  assert.deepEqual(dto.readPlan(row, new Map([[x.id, x]])), p)
})
test('Workout DTO preserves set order, effort, timestamps, zero kcal and exercise history', () => {
  const x = m.exercise('Bench')
  const w = m.start({ name: 'Push', items: [m.target(x)] })
  const result = { id: crypto.randomUUID(), kg: 42.5, reps: 9, seconds: 0, effort: 'RIR 2', kind: 'Warm-up' }
  const log = m.record(m.record(w, result), {
    ...result,
    id: crypto.randomUUID(),
    effort: 'Just right',
    kind: 'Working',
  })
  const wire = dto.workoutRecord({ ...log, kcal: '0' })
  assert.equal(wire.kcal, 0)
  assert.deepEqual(
    wire.items[0].sets.map((s) => s.effort),
    ['RIR_2', 'JUST_RIGHT'],
  )
  const restored = dto.readWorkout({
    ...wire,
    planName: null,
    items: wire.items.map((a) => ({
      ...a,
      exerciseName: 'Original',
      mode: 'WEIGHT_REPS',
      muscle: 'Chest',
      secondary: '',
      equipment: '',
      instructions: '',
      cues: '',
    })),
  })
  assert.equal(restored.started, w.started)
  assert.equal(restored.lastSetId, log.lastSetId)
  assert.equal(restored.items[0].x.name, 'Original')
  assert.deepEqual(
    restored.items[0].sets.map((s) => [s.kg, s.reps, s.effort, s.kind]),
    [
      [42.5, 9, 'RIR 2', 'Warm-up'],
      [42.5, 9, 'Just right', 'Working'],
    ],
  )
})
test('Check-in and goal DTOs preserve zero, blank fields and measurement identity', () => {
  const c = {
    ...m.check('2026-12-27'),
    energy: '0',
    measurements: [{ id: crypto.randomUUID(), name: 'Hip', cm: '90.5' }],
  }
  assert.deepEqual(dto.readCheck(dto.checkRecord(c)), c)
  const g = { ...m.goal(), base: '85', target: '78' }
  assert.deepEqual(dto.readGoal(dto.goalRecord(g)), g)
})
test('A delayed workout response cannot erase newer set edits', () => {
  const draft = m.start({ name: 'A', items: [m.target(starters[0])] })
  let cache = enqueue(hydrate({ data: {}, revision: 0 }), { draft })
  const updated = m.record(draft, { id: crypto.randomUUID(), kg: 50, reps: 9, seconds: 0, effort: 'Hard' })
  cache = enqueue(cache, { draft: updated })
  const pending = acknowledge(cache, cache.queue[0].operation, draft)
  assert.equal(pending.data.draft?.items[0].sets.length, 1)
  const saved = acknowledge(pending, pending.queue[0].operation, { ...updated, planName: 'Saved name' })
  assert.equal(saved.data.draft?.planName, 'Saved name')
})

import { circumferences, primaryMeasurements, readings, setReading } from '../src/pages/cook-book/fitness/measurements'

test('The eight default measurements include forearm and shoulders without losing any options', () => {
  assert.deepEqual(primaryMeasurements, ['Waist', 'Hips', 'Chest', 'Biceps', 'Thigh', 'Calf', 'Forearm', 'Shoulders'])
  assert.equal(circumferences.length, 32)
})

test('Relaxed arm readings remain distinct for each side', () => {
  const names = circumferences.filter(name => name.startsWith('Relaxed arm'))
  assert.deepEqual(names, ['Relaxed arm', 'Relaxed arm (L)', 'Relaxed arm (R)'])
  const day = names.reduce((c, name, i) => setReading(c, name, String(30 + i)), m.check('2026-03-16'))
  assert.deepEqual([...readings(day).values()], ['30', '31', '32'])
})

test('Optional circumferences keep legacy waist values and never graph blanks as zero', () => {
  const old = { ...m.check('2026-03-01'), waist: '86' }
  const empty = m.check('2026-03-02')
  const arm = setReading(empty, 'Biceps', '32.5')
  assert.equal(new Set(circumferences).size, circumferences.length)
  assert.equal(setReading(old, 'Waist', '84').waist, '84')
  assert.equal(setReading(arm, 'Biceps', '33').measurements[0].id, arm.measurements[0].id)
  assert.deepEqual(setReading(arm, 'Biceps', '').measurements, [])
  const duplicate = { ...old, measurements: [{ id: 'existing', name: ' waist ', cm: '87' }] }
  assert.deepEqual([...readings(duplicate)], [['Waist','87']])
  const points = recoverySeries([old, arm], [], old.date, empty.date)
  assert.equal(points[0]['Waist (cm)'], 86)
  assert.equal(points[1]['Waist (cm)'], undefined)
  assert.equal(points[1]['Biceps (cm)'], 32.5)
  assert.equal(points[0]['Biceps (cm)'], undefined)
})

test('Duration timer records elapsed seconds and clamps delayed ticks to the target', () => {
  assert.equal(m.holdProgress(60, 1000, 1000).seconds, 0)
  const paused = m.holdProgress(60, 1000, 12400)
  assert.equal(paused.seconds, 11)
  const resume = 80000 - paused.ms
  assert.deepEqual(m.holdProgress(60, resume, 80000), paused)
  assert.deepEqual(m.holdProgress(60, resume, 145000), { ms: 60000, seconds: 60, left: 0 })
})

test('Pausing a hold twice before the first full second preserves both fractions', () => {
  const first = m.holdProgress(60, 1000, 1450)
  const second = m.holdProgress(60, 9000 - first.ms, 9450)
  assert.deepEqual(second, { ms: 900, seconds: 0, left: 60 })
  assert.equal(m.holdProgress(60, 11000 - second.ms, 11100).seconds, 1)
})

test('A fractional plan target finishes at its exact duration', () => {
  assert.equal(m.holdProgress(1.5, 0, 1499).left, 1)
  assert.deepEqual(m.holdProgress(1.5, 0, 1500), { ms: 1500, seconds: 1.5, left: 0 })
})

test('Removing a selected entry keeps other exercise IDs, rest and plan targets intact', () => {
  const plan = { name: 'Two lifts', items: starters.slice(0, 2).map(x => m.target(x)) }
  const set = { id: 'one', kg: 5, reps: 4, seconds: 0, effort: '' }
  const first = m.record(m.start(plan), set)
  const both = m.record({ ...first, index: 1 }, { ...set, id: 'two' })
  const corrected = m.removeEntry(both, both.items[0].id, 'one')
  assert.equal(corrected.items[0].sets.length, 0)
  assert.equal(corrected.lastSetId, 'two')
  assert.equal(corrected.deadline, both.deadline)
  const only = m.removeEntry({ ...both, ended: 123 }, both.items[0].id)
  assert.equal(only.ended, 123)
  assert.equal(only.items[only.index], both.items[1])
  assert.equal(plan.items.length, 2)
  const empty = m.removeEntry(only, only.items[0].id)
  assert.equal(empty.index, 0)
  assert.equal(empty.deadline, 0)
  assert.equal(empty.lastSetId, '')
  assert.equal(empty.items.length, 0)
})

test('New sets are working sets and only the four quick ratings are offered', () => {
  const w = m.start({ name: 'Press', items: [m.target(starters[0])] })
  const r = { id: 'plain', kg: 22, reps: 6, seconds: 0, effort: '' }
  const saved = dto.workoutRecord(m.record(w, r)).items[0].sets[0]
  assert.equal(saved.kind, 'WORKING')
  assert.equal(saved.effort, null)
  assert.deepEqual(m.efforts, ['Easy', 'Just right', 'Hard', 'Failure'])
})

test('Exercise defaults, plan targets and in-session adjustments are independent', () => {
  const x = { ...starters[0], defaultSets: 5 }
  assert.equal(m.target(dto.readExercise(dto.exerciseRecord(x))).count, 5)
  assert.equal(m.defaultSets(starters[5]), 1)
  const target = { ...m.target(x), count: 2 }
  const w = m.start({ name: 'Upper', items: [target, m.target(starters[1])] })
  const logged = m.record(w, { id: 'one', kg: 5, reps: 6, seconds: 0, effort: '' })
  const next = m.changeTarget(logged, -1)
  assert.equal(next.index, 1)
  assert.equal(next.items[0].sets.length, 1)
  assert.equal(next.items[0].count, 1)
  assert.equal(m.changeTarget({ ...next, index: 0 }, -1).items[0].count, 1)
  assert.equal(m.changeTarget(w, 1).items[0].count, 3)
  assert.equal(target.count, 2)
  assert.equal(x.defaultSets, 5)
})

test('Skip targets only this workout and the wire format retains session notes and cues', () => {
  const item = { ...m.target(starters[0]), notes: 'Plan note', group: 'A' }
  const plan = { ...m.plan(), days: [{ ...m.day(), items: [item, m.target(starters[1])] }] }
  const workout = m.sessionForPlan(plan)!
  const skipped = m.toggleSkip({ ...workout, notes: 'Late start' })
  assert.equal(skipped.index, 1)
  assert.equal(skipped.items[0].skipped, true)
  assert.equal(workout.items[0].skipped, false)
  const wire = dto.workoutRecord(skipped)
  assert.equal(wire.notes, 'Late start')
  assert.equal(wire.items[0].skipped, true)
  assert.ok(!('notes' in wire.items[0]) && !('supersetGroup' in wire.items[0]))
  const saved = dto.planRecord(plan, true).days[0].items[0]
  assert.equal(saved.notes, 'Plan note')
  assert.equal(saved.supersetGroup, 'A')
})

test('Weight alone needs no empty check-in and partial recovery keeps zeros distinct from missing values', () => {
  const blank = m.check('2026-03-17')
  assert.equal(m.hasCheckData(blank), false)
  for (const field of ['sleep', 'energy', 'soreness', 'notes']) {
    const partial = { ...blank, [field]: '0' }
    assert.ok(m.hasCheckData(partial))
    assert.ok(m.validCheck(partial))
  }
  const record = dto.checkRecord({ ...blank, energy: '0' })
  assert.equal(record.energy, 0)
  assert.equal(record.sleepHours, null)
  assert.equal(record.soreness, null)
  assert.ok(m.hasCheckData({ ...blank, measurements: [{ id: 'arm', name: 'Biceps', cm: '32' }] }))
})

test('Day navigation crosses year and leap month boundaries in local time', () => {
  assert.equal(m.plus('2027-01-01', -1), '2026-12-31')
  assert.equal(m.plus('2026-12-31', 1), '2027-01-01')
  assert.equal(m.plus('2028-03-01', -1), '2028-02-29')
  assert.equal(m.plus('2028-02-29', 1), '2028-03-01')
})

import { evaluate, exerciseMetrics, goalPoints, measurementOptions, targetText, validPerformance, type PerformanceGoal } from '../src/pages/cook-book/fitness/performance'

const pressGoal: PerformanceGoal = {
  id: 'target', cadence: null, metric: 'LOAD', exerciseId: 'bench', measurement: null,
  targetValue: 200, repetitions: 2, maxSeconds: null, archived: false,
  startDate: '2026-03-01', targetDate: null,
}

function logged(x: m.Exercise, sets: Partial<m.Result>[], date = '2026-03-02') {
  const w = m.start({ name: 'Training', items: [m.target(x)] }, '', '', date)
  w.items[0].sets = sets.map(s => ({ id: crypto.randomUUID(), reps: 1, seconds: 0, kg: 0, effort: 'Hard', ...s }))
  w.ended = w.started + 100
  return w
}

test('Body goals share check-in names and remember a qualifying result after a later change', () => {
  const checks = ['5', '6', '5.5'].map((cm, i) => setReading(m.check('2026-03-0' + (i + 1)), 'Toe', cm))
  assert.deepEqual(measurementOptions(checks), [...circumferences, 'Toe'])
  const goal: PerformanceGoal = { ...pressGoal, exerciseId: null, measurement: 'Toe', metric: 'INCREASE', repetitions: null, targetValue: 6 }
  const points = goalPoints(goal, { ...m.initial, checks }, '2026-03-10')
  assert.equal(evaluate(goal, points).achieved?.date, '2026-03-02')
  assert.equal(evaluate(goal, points).current?.value, 5.5)
  assert.equal(evaluate({ ...goal, metric: 'DECREASE', targetValue: 4 }, points).achieved, undefined)
})

test('Only a matching finished working set can satisfy load and reps together', () => {
  const good = logged(starters[0], [{ kg: 200, reps: 2 }])
  const sessions = [
    { ...good, ended: 0 }, { ...good, date: '2026-02-28' }, { ...good, date: '2026-03-04' },
    logged(starters[1], [{ kg: 200, reps: 2 }]),
    logged(starters[0], [{ kg: 220, reps: 2, kind: 'Warm-up' }, { kg: 205 }, { kg: 160, reps: 3 }]),
  ]
  const points = goalPoints(pressGoal, { ...m.initial, sessions }, '2026-03-03')
  assert.equal(evaluate(pressGoal, points).percent, 80)
  assert.equal(evaluate(pressGoal, goalPoints(pressGoal, { ...m.initial, sessions: [good] }, '2026-03-03')).percent, 100)
  assert.ok(!validPerformance({ ...pressGoal, repetitions: 1.5 }))
})

test('A fast short ride and a long slow ride cannot be combined into a record', () => {
  const x = m.exercise('Bike', '', '', 'Cardio')
  const goal: PerformanceGoal = { ...pressGoal, metric: 'DISTANCE', exerciseId: x.id, targetValue: 100, maxSeconds: 21600, repetitions: null }
  const sessions = [logged(x, [{ km: 100, seconds: 21601 }, { km: 98, seconds: 17000 }, { km: 101, seconds: 0 }])]
  const result = () => evaluate(goal, goalPoints(goal, { ...m.initial, sessions }, '2026-03-05'))
  assert.equal(result().achieved, undefined)
  sessions.push(logged(x, [{ km: 100, seconds: 21600 }]))
  assert.equal(result().achieved?.seconds, 21600)
  assert.equal(goalPoints({ ...goal, targetDate: '2026-03-01' }, { ...m.initial, sessions }, '2026-03-05').length, 0)
})

test('Independent goals survive rebase and deletes do not pause weight goals', () => {
  const weight = m.goal()
  const before = hydrate({ data: { goals: [weight] }, revision: 1 })
  const created = enqueue(before, { performanceGoals: [pressGoal] })
  assert.equal(created.queue[0].resource, 'performance-goals')
  const removed = enqueue(created, { performanceGoals: [] })
  const merged = rebase(before, removed.queue)
  assert.deepEqual(merged.data.performanceGoals, [])
  assert.equal(merged.data.goals[0].status, 'Active')
  assert.deepEqual(rebase(before, enqueue(before, { goals: [] }).queue).data.goals, [])
})

const weeklyGoal: PerformanceGoal = {
  ...pressGoal, metric: 'WORKOUTS', exerciseId: null, targetValue: 3, repetitions: null,
  cadence: 'WEEK', startDate: '2026-03-04',
}

test('Each completed workout counts once, with a partial first week and a fresh Monday', () => {
  const sessions = ['2026-03-03', '2026-03-04', '2026-03-04', '2026-03-08', '2026-03-10']
    .map(date => logged(starters[0], [{ reps: 10 }, { reps: 8 }], date))
  sessions.push({ ...sessions[2], ended: 0 }, logged(starters[0], [{ kind: 'Warm-up' }], '2026-03-09'))
  const skipped = logged(starters[0], [{ reps: 5 }], '2026-03-09')
  skipped.items[0].skipped = true
  const data = { ...m.initial, sessions: [...sessions, skipped] }
  const sunday = goalPoints(weeklyGoal, data, '2026-03-08')
  assert.equal(evaluate(weeklyGoal, sunday).achieved?.date, '2026-03-08')
  const monday = goalPoints(weeklyGoal, data, '2026-03-09')
  assert.deepEqual(monday.map(p => p.value), [3, 0])
  assert.equal(evaluate(weeklyGoal, monday).achieved, undefined)
  assert.equal(evaluate(weeklyGoal, monday).percent, 0)
  assert.equal(monday[1].until, '2026-03-15')
  assert.ok(!validPerformance({ ...weeklyGoal, targetValue: 1.5 }))
})

test('Monthly distance counts matching rides, includes leap day and clips at the deadline', () => {
  const x = m.exercise('Cycle', '', '', 'Cardio')
  const g: PerformanceGoal = { ...weeklyGoal, targetValue: 500, metric: 'TOTAL_DISTANCE', exerciseId: x.id,
    cadence: 'MONTH', startDate: '2028-02-01', targetDate: '2028-03-12' }
  const sessions = [
    logged(x, [{ km: 200 }, { km: 100 }], '2028-02-01'), logged(x, [{ km: 200 }], '2028-02-29'),
    logged(starters[5], [{ km: 40 }], '2028-03-01'), logged(x, [{ km: 35 }], '2028-03-12'),
    logged(x, [{ km: 480 }], '2028-03-13'),
  ]
  const points = goalPoints(g, { ...m.initial, sessions }, '2028-04-04')
  assert.deepEqual(points.map(p => p.value), [500, 35])
  assert.equal(points[0].reached, '2028-02-29')
  assert.equal(points[1].until, '2028-03-12')
  assert.equal(evaluate(g, points).percent, 7)
})

test('Yearly counts, repetitions and duration use calendar years and recalculate after removal', () => {
  const g: PerformanceGoal = { ...weeklyGoal, targetValue: 100, cadence: 'YEAR' }
  const sessions = [
    logged(starters[0], [{ reps: 10 }], '2026-12-31'),
    logged(starters[0], [{ reps: 7 }, { reps: 4 }], '2027-01-01'),
    logged(starters.find(x => x.id === 'plank')!, [{ seconds: 60 }, { seconds: 90 }], '2027-01-01'),
  ]
  const values = (patch: Partial<PerformanceGoal>) =>
    goalPoints({ ...g, ...patch }, { ...m.initial, sessions }, '2027-01-03').map(p => p.value)
  assert.deepEqual(values({}), [1, 2])
  assert.deepEqual(values({ metric: 'TOTAL_REPS', exerciseId: 'bench' }), [10, 11])
  assert.deepEqual(values({ metric: 'TOTAL_DURATION', exerciseId: 'plank' }), [0, 150])
  sessions.pop()
  assert.deepEqual(values({}), [1, 1])
})

import { allGoals, goalKinds, goalRows, groupGoals } from '../src/pages/cook-book/fitness/goalList'

test('Goal groups use creation categories and combine name, status and category filters', () => {
  const toe: PerformanceGoal = {
    ...pressGoal, id: 'toe', metric: 'INCREASE', exerciseId: null, measurement: 'Big toe', repetitions: null, targetValue: 6,
  }
  const recurring: PerformanceGoal = {
    ...weeklyGoal, id: 'reps', metric: 'TOTAL_REPS', exerciseId: 'bench', archived: true,
  }
  const weight = { ...m.goal(), start: '2026-03-01', base: '85', target: '80' }
  const data = {
    ...m.initial, goals: [weight], exercises: starters,
    performanceGoals: [recurring, toe, pressGoal],
    checks: [setReading(m.check('2026-03-05'), 'Big toe', '6')],
  }
  const rows = goalRows(data, [{ date: '2026-03-05', kg: 80 }], '2026-03-06')
  const groups = (filters: Partial<typeof allGoals>) => groupGoals(rows, { ...allGoals, ...filters })
  const kinds = (filters: Partial<typeof allGoals>) => groups(filters).map(group => group.kind)
  assert.deepEqual(kinds({}), goalKinds)
  assert.deepEqual(kinds({ status: 'Active' }), ['Exercise'])
  assert.deepEqual(kinds({ status: 'Achieved' }), ['Weight', 'Measurement'])
  assert.deepEqual(kinds({ query: '  BeNcH ' }), ['Exercise', 'Recurring'])
  assert.deepEqual(kinds({ query: 'bench', status: 'Archived' }), ['Recurring'])
  assert.deepEqual(kinds({ query: 'press', category: 'Exercise' }), ['Exercise'])
  assert.deepEqual(kinds({ query: 'Toe', category: 'Measurement', status: 'Achieved' }), ['Measurement'])
  assert.deepEqual(kinds({ query: 'Toe', status: 'Active' }), [])
  assert.deepEqual(kinds({ query: 'lose', category: 'Weight' }), ['Weight'])
  assert.deepEqual(kinds({ query: '   ' }), goalKinds)
  assert.deepEqual(groupGoals([], allGoals), [])
})

test('Workout frequency is searchable without an exercise and respects archived status', () => {
  const rows = goalRows({ ...m.initial, performanceGoals: [weeklyGoal, { ...weeklyGoal, id: 'old', archived: true }] },
    [], '2026-03-06')
  const groups = groupGoals(rows, { ...allGoals, query: 'frequency' })
  assert.equal(groups.length, 1)
  assert.equal(groups[0].items.length, 2)
  assert.equal(groupGoals(rows, { ...allGoals, status: 'Archived' })[0].items[0].goal.id, 'old')
})

import { elapsedText, resolveWorkoutTime, trainingTime, workoutClock, workoutRange } from '../src/pages/cook-book/fitness/workoutTime'

test('Workout clock keeps precise automatic times and supports backdated overnight edits', () => {
  const started = Date.parse('2027-01-03T13:02:35.432')
  const ended = started + 52123
  const w = { started, ended: 0, date: '2027-01-03' }
  const clock = workoutClock(w, ended)
  assert.deepEqual(resolveWorkoutTime(w, clock), { started, ended })
  const times = resolveWorkoutTime({ ...w, date: '2026-12-31' }, { ...clock, start: '23:30', end: '01:00' })!
  assert.equal(times.started, Date.parse('2026-12-31T23:30'))
  assert.equal(times.ended, Date.parse('2027-01-01T01:00'))
  assert.equal(workoutRange(times), '23:30–01:00 (+1 day)')
  assert.equal(resolveWorkoutTime(w, { ...clock, end: '' }), null)
  assert.equal(resolveWorkoutTime(w, { ...clock, start: '15:00', end: '15:00' }), null)
  assert.equal(resolveWorkoutTime(w, { ...clock, start: '25:01' }), null)
})

test('Workout time stats ignore drafts and use elapsed time including breaks', () => {
  const stats = trainingTime([{started: 1000, ended: 3601000}, {started: 1000, ended: 1801000}, {started: 500, ended: 0}])
  assert.deepEqual(stats, { total: 5400, average: 2700, longest: 3600 })
  assert.equal(elapsedText(stats.total), '1 h 30 min')
  assert.equal(trainingTime([]).average, 0)
})

import { cardioRates, durationParts, durationSeconds, durationText, paceText } from '../src/pages/cook-book/fitness/duration'

test('Long cardio efforts and time limits share whole hour, minute and second fields', () => {
  for (const seconds of [0, 5, 65, 3599, 3600, 10800, 36000, 91201])
    assert.equal(durationSeconds(durationParts(seconds)), seconds)
  assert.equal(durationText(65), '00:01:05')
  assert.equal(durationText(36000), '10:00:00')
  for (const parts of [['', '60', '0'], ['1', '', '60'], ['0.5', '', ''], ['-1', '0', '0']])
    assert.ok(Number.isNaN(durationSeconds(parts)))
})

test('Cardio progress combines distance and seconds only in the same finished working set', () => {
  const x = starters[6]
  const w = logged(x, [{km: 100, seconds: 10800}, {km: 100, seconds: 36000}, {km: 5}, {seconds: 1800},
    {km: 5, seconds: 1800, kind: 'Warm-up'}])
  const skip = logged(x, [{km: 5, seconds: 1200}])
  skip.items[0].skipped = true
  const {cardio} = m.stats([w, skip, {...w, ended: 0}], x, 0, 0)
  assert.deepEqual(cardio.map(p => p.speed), [100 / 3, 10])
  assert.deepEqual(cardio.map(p => paceText(p.pace)), ['1:48 min/km', '6:00 min/km'])
  assert.match(m.resultText(x, w.items[0].sets[0]), /03:00:00 100 km 33.3 km\/h 1:48 min\/km/)
  assert.equal(cardioRates({km: 0, seconds: 300}), undefined)
  assert.equal(cardioRates({km: 5, seconds: 0}), undefined)
})

test('Training time counts whole workouts once including breaks and follows the start date after corrections', () => {
  const g: PerformanceGoal = { ...weeklyGoal, metric: 'WORKOUT_TIME', targetValue: 18000 }
  const session = (date: string, hours: number) => {
    const w = logged(starters[0], [{ seconds: 200 }, { seconds: 400 }], date)
    w.started = Date.parse(date + 'T23:00:00')
    w.ended = w.started + hours * 3600000
    return w
  }
  const sessions = [session('2026-03-03', 4), session('2026-03-04', 2), session('2026-03-08', 3),
    { ...session('2026-03-08', 1), ended: 0 }, session('2026-03-09', 1)]
  const data = { ...m.initial, sessions, performanceGoals: [g] }
  const points = goalPoints(g, data, '2026-03-09')
  assert.deepEqual(points.map(p => p.value), [18000, 3600])
  assert.equal(points[0].reached, '2026-03-08')
  assert.equal(evaluate(g, points).percent, 20)
  assert.equal(targetText(g), '05:00:00 per week')
  assert.equal(goalRows(data, [], '2026-03-08')[0].name, 'Training time')
  sessions[2].ended -= 60000
  assert.equal(evaluate(g, goalPoints(g, data, '2026-03-08')).achieved, undefined)
  for (const cadence of ['MONTH', 'YEAR'] as const) {
    assert.equal(goalPoints({ ...g, cadence }, data, '2026-03-09')[0].value, 21540)
  }
  assert.ok(validPerformance(g))
  assert.ok(!validPerformance({ ...g, cadence: null }))
  assert.ok(!validPerformance({ ...g, exerciseId: starters[0].id }))
})

test('Cardio targets use unrounded rates from individual efforts, including exact threshold results', () => {
  const x = m.exercise('Run', '', '', 'Cardio')
  const speed: PerformanceGoal = { ...pressGoal, exerciseId: x.id, metric: 'SPEED', repetitions: null, targetValue: 12 }
  const pace: PerformanceGoal = { ...speed, id: 'pace', metric: 'PACE', targetValue: 300 }
  const skip = logged(x, [{ km: 5, seconds: 1000 }])
  skip.items[0].skipped = true
  const sessions = [logged(x, [{ km: 10, seconds: 3001 }, { km: 5 }, { seconds: 30 },
    { km: 10, seconds: 2400, kind: 'Warm-up' }]), skip, { ...logged(x, [{ km: 1, seconds: 200 }]), ended: 0 },
    logged(m.exercise('Bike', '', '', 'Cardio'), [{ km: 100, seconds: 10800 }])]
  const data = { ...m.initial, exercises: [x], sessions, performanceGoals: [speed, pace] }
  const points = (goal: PerformanceGoal) => goalPoints(goal, data, '2026-03-06')
  for (const goal of [speed, pace]) {
    assert.ok(validPerformance(goal))
    assert.equal(points(goal).length, 1)
    assert.equal(evaluate(goal, points(goal)).percent, 99)
    assert.ok(!validPerformance({ ...goal, exerciseId: null }))
    assert.ok(!validPerformance({ ...goal, cadence: 'YEAR' }))
    assert.ok(!validPerformance({ ...goal, maxSeconds: 1000 }))
    assert.ok(!exerciseMetrics(x, true).includes(goal.metric))
    assert.ok(!exerciseMetrics(m.exercise('Plank', '', '', 'Duration')).includes(goal.metric))
  }
  sessions.push(logged(x, [{ km: 5, seconds: 1500 }, { km: 5, seconds: 1200 }], '2026-03-04'))
  assert.equal(evaluate(speed, points(speed)).achieved?.value, 12)
  assert.equal(evaluate(speed, points(speed)).current?.value, 15)
  assert.equal(evaluate(pace, points(pace)).achieved?.value, 300)
  assert.equal(evaluate(pace, points(pace)).current?.value, 240)
  assert.equal(targetText(speed), 'At least 12 km/h')
  assert.equal(targetText(pace), '5:00 min/km or faster')
  assert.equal(paceText(points(pace)[0].value, true), '5:00.1 min/km')
  const rows = goalRows(data, [], '2026-03-06')
  assert.equal(groupGoals(rows, { ...allGoals, query: 'pace' })[0].items[0].name, 'Run · Pace')
  assert.ok(!validPerformance({ ...pace, targetValue: 299.5 }))
  assert.deepEqual(durationParts(300, true), ['5', ''])
  assert.equal(durationSeconds(durationParts(3901, true)), 3901)
  assert.ok(Number.isNaN(durationSeconds(['1', '60'])))
})

test('Morning and evening sessions keep their own exercises after offline sync and count toward both goals', () => {
  const date = '2026-03-05'
  const session = (exercise: m.Exercise, hour: number, minutes: number, kcal: string) => {
    const w = logged(exercise, [{ seconds: minutes * 60, km: 10 }], date)
    w.started = Date.parse(date + 'T' + String(hour).padStart(2, '0') + ':00:00')
    w.ended = w.started + minutes * 60000
    w.kcal = kcal
    return w
  }
  const morning = session(starters[6], 7, 30, '300')
  const evening = session(starters[5], 18, 90, '100')
  const base = hydrate({ revision: 1, data: { ...m.initial, draft: { ...morning, ended: 0 } } })
  const finished = enqueue(base, { draft: null, sessions: [morning] })
  const active = enqueue(finished, { draft: { ...evening, ended: 0 } })
  const pending = enqueue(active, { draft: null, sessions: m.upsert(active.data.sessions, evening) })
  const { data } = rebase(base, pending.queue)
  assert.equal(data.draft, null)
  const sessions = [...data.sessions].reverse()
  const day = m.workoutsOn([...sessions, { ...evening, ended: 0 }, { ...morning, date: '2026-03-06' }], date)
  assert.deepEqual(day.map(w => w.items[0].x.name), ['Cycling', 'Running'])
  assert.deepEqual(day.map(workoutRange), ['07:00–07:30', '18:00–19:30'])
  assert.equal(trainingTime(day).total, 7200)
  assert.equal(m.burned(sessions, date), 400)
  assert.equal(goalPoints(weeklyGoal, data, date)[0].value, 2)
  assert.equal(goalPoints({ ...weeklyGoal, metric: 'WORKOUT_TIME' }, data, date)[0].value, 7200)
  assert.deepEqual(m.history(sessions, date, date, '', '').map(w => w.id), [evening.id, morning.id])
  const corrected = m.upsert(sessions, { ...morning, kcal: '200' })
  assert.equal(m.burned(corrected, date), 300)
  assert.equal(corrected[0], evening)
  const secondRide = { ...evening, items: morning.items }
  assert.deepEqual(m.stats([secondRide, morning], starters[6], 0, 0).cardio.map(point => point.started),
    [morning.started, evening.started])
})

test('Training days count each qualifying start date once, separately from workout frequency', () => {
  const goal: PerformanceGoal = { ...weeklyGoal, metric: 'TRAINING_DAYS' }
  const workout = (date: string) => logged(starters[0], [{ reps: 10 }], date)
  const sessions = Array.from({ length: 3 }, () => workout('2026-03-04'))
  const skipped = workout('2026-03-05')
  skipped.items[0].skipped = true
  sessions.push(skipped, logged(starters[1], [{ kind: 'Warm-up' }], '2026-03-06'),
    { ...workout('2026-03-07'), ended: 0 }, workout('2026-03-03'))
  const data = { ...m.initial, sessions, performanceGoals: [goal] }
  const results = () => goalPoints(goal, data, '2026-03-08')
  assert.equal(evaluate(weeklyGoal, goalPoints(weeklyGoal, data, '2026-03-08')).percent, 100)
  assert.equal(results()[0].value, 1)
  assert.equal(evaluate(goal, results()).percent, 33)
  assert.equal(targetText(goal), '3 training days per week')
  assert.equal(targetText({ ...goal, targetValue: 1 }), '1 training day per week')
  sessions.push(workout('2026-03-08'), workout('2026-03-05'))
  assert.equal(results()[0].reached, '2026-03-08')
  assert.deepEqual(goalPoints(goal, data, '2026-03-09').map(p => p.value), [3, 0])
  sessions.shift()
  assert.equal(results()[0].value, 3)
  sessions.pop()
  assert.equal(results()[0].value, 2)
  assert.equal(results()[0].reached, undefined)
  const groups = groupGoals(goalRows(data, [], '2026-03-08'), { ...allGoals, query: 'training days' })
  assert.equal(groups[0].kind, 'Recurring')
  for (const cadence of ['WEEK', 'MONTH', 'YEAR'] as const) {
    const limit = { WEEK: 7, MONTH: 31, YEAR: 366 }[cadence]
    assert.ok(validPerformance({ ...goal, cadence, targetValue: limit }))
    for (const targetValue of [0, 1.5, limit + 1])
      assert.ok(!validPerformance({ ...goal, cadence, targetValue }))
  }
  assert.ok(!validPerformance({ ...goal, cadence: null }))
  assert.ok(!validPerformance({ ...goal, exerciseId: starters[0].id }))
  assert.ok(validPerformance({ ...weeklyGoal, targetValue: 8 }))
})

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
test('Retry and detect stale journal updates', () => {
  const a = { data: m.initial, revision: 1 }
  assert.equal(m.reconcile(a, { ...a, revision: 2 }), 'synced')
  assert.equal(m.reconcile(a, { data: { ...m.initial, exercises: [] }, revision: 2 }), 'conflict')
})

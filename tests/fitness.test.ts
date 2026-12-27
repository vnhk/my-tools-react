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

const test = require('node:test')
const assert = require('node:assert/strict')
const { assignColors, sample, distance } = require('../../scripts/cities/line-colors')

test('reserve later official colors, including shared colors, before assigning fallbacks', () => {
  const lines = {}
  const ids = new Set()
  for (let i = 0; i < 25; i++) {
    ids.add('L' + i)
    lines['L' + i] = { color: '#FF0100', backgroundColor: '#FF0100' }
  }
  lines.a = { color: '#FF0000' }
  lines.b = { color: '#FF0000' }
  const routes = [...ids].map(line => ({ properties: { line } }))
  assignColors(lines, routes, ids)
  assert.deepEqual(lines.a, { color: '#FF0000' })
  assert.deepEqual(lines.b, lines.a)
  const used = [sample(lines.a.color)]
  for (const { properties } of routes) {
    const line = lines[properties.line]
    assert.equal(properties.color, line.color)
    assert.equal(line.backgroundColor, line.color)
    const c = sample(line.color)
    assert.ok(used.every(p => distance(c, p) > 0.1 ** 2))
    used.push(c)
  }
})

test('Pyongyang routes match their badges and remain visually separated', () => {
  const lines = require('../../src/app/(game)/asia/north-korea/pyongyang/data/lines.json')
  const routes = require('../../src/app/(game)/asia/north-korea/pyongyang/data/routes.json')
  const used = []
  for (const line of Object.values(lines)) {
    const c = sample(line.color)
    assert.ok(used.every(p => distance(c, p) > 0.12 ** 2))
    used.push(c)
  }
  for (const { properties } of routes.features)
    assert.equal(properties.color, lines[properties.line].backgroundColor)
})

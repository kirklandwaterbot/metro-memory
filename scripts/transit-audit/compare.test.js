const test = require('node:test')
const assert = require('node:assert/strict')
const { inventory, compare } = require('./compare')
const { batch, summary, source } = require('./run')

function node(id, name = 'Stop ' + id, lat = id / 100) {
  return { type: 'node', id, lat, lon: 0, tags: { name } }
}
function route(id, ids, ref = '1') {
  return { type: 'relation', id, tags: { route: 'subway', network: 'Example', ref },
    members: ids.map(ref => ({ ref, type: 'node', role: 'stop' })) }
}
const nodes = [1, 2, 3, 4, 5, 6].map(id => node(id))
const lines = inventory(nodes.slice(0, 5).map(n => ({
  properties: { name: n.tags.name, order: n.id, line: 'A' }, geometry: { coordinates: [0, n.lat] },
})), { A: { name: 'Line 1' } })
const normal = route(90, [1, 2, 3, 4, 5])
const scan = (...routes) => compare(lines, { elements: [...nodes, ...routes] })
const kinds = result => result.findings.map(f => f.kind)
test('both directions, short turns and translations', () => {
  const local = node(1, '一')
  local.tags['name:en'] = 'Stop 1'
  assert.deepEqual(scan(normal, local, route(91, [5, 4, 3, 2, 1]), route(92, [1, 2, 3])),
    { compared: 1, skipped: [], findings: [] })
})
test('station and service changes', () => {
  assert.deepEqual(kinds(scan(normal, node(2, 'New name'), node(3, 'Stop 3', 0.034))), ['Possible rename', 'Possible relocation'])
  assert.deepEqual(kinds(scan(route(90, [1, 2, 4, 5, 6]))), ['Additional stop', 'Stop absent from route'])
  assert.deepEqual(kinds(scan(route(90, [1, 3, 2, 4, 5]))), ['Changed stop order'])
  assert.deepEqual(kinds(scan(normal, route(91, [4, 5, 6], '2'))), ['Possible new route'])
})
test('reject incomplete data and avoid mass removal alerts', () => {
  assert.throws(() => scan())
  assert.throws(() => scan(route(90, [1, 2, 7])))
  assert.throws(() => compare(lines, { elements: [...nodes, normal], remark: 'timeout' }))
  assert.deepEqual(kinds(scan(route(90, [1, 2]))), ['Route mismatch'])
  const pinned = [{ ...lines[0], ids: new Set([90, 91]) }]
  const result = compare(pinned, { elements: [...nodes, normal] })
  assert.deepEqual(kinds(result), ['Missing route relation'])
  assert.equal(result.compared, 0)
})
test('rotation covers the full list and reports escape external text', () => {
  const ids = Array.from({ length: 43 }, (_, i) => i)
  assert.equal(new Set([0, 1, 2].flatMap(day => batch(ids, day * 86400000))).size, 43)
  assert.doesNotMatch(summary([{ slug: 'x', error: '<img> @person' }]), /<img>|@person/)
})
test('Adana uses its curated relation IDs', () => {
  const { queries: [q], lines } = source('adana', 'europe/turkey/adana')
  assert.equal(lines.length, 1)
  assert.match(q, /rel\(id:7838816,7838817\)/)
})

test('Korean station suffix and US state abbreviations', () => {
  const local = inventory(['Puhŭng (부흥)', 'Windsor, CT', 'Philadelphia, PA'].map((name, i) => ({
    properties: { name, line: 'A' }, geometry: { coordinates: [0, (i + 1) / 100] },
  })), { A: { name: '1' } })
  const elements = [node(1, '부흥역'), node(2, 'Windsor'), node(3, 'Philadelphia 30th Street Station'), route(5, [1, 2, 3])]
  assert.deepEqual(compare(local, { elements }), { compared: 1, skipped: [], findings: [] })
})
test('named platforms can supply missing stop names', () => {
  const unnamed = { ...nodes[0], tags: {} }
  const r = route(10, [1, 2, 3, 4, 5])
  r.members.splice(1, 0, { type: 'way', ref: 20, role: 'platform' })
  const platform = { type: 'way', id: 20, center: { lon: 0, lat: 0.01 }, tags: { name: 'Stop 1' } }
  assert.deepEqual(scan(r, unnamed, platform), { compared: 1, skipped: [], findings: [] })
})

test('NYC ordinals and abbreviated street names', () => {
  const local = inventory(['86 St', 'Crown Hts - Utica Av', '14 St - Union Sq'].map((name, i) => ({
    properties: { name, line: 'A' }, geometry: { coordinates: [0, (i + 1) / 100] },
  })), { A: { name: '1' } })
  const elements = [node(1, '86th Street'), node(2, 'Crown Heights–Utica Avenue'), node(3, '14th Street–Union Square'), route(5, [1, 2, 3])]
  assert.deepEqual(compare(local, { elements }), { compared: 1, skipped: [], findings: [] })
})

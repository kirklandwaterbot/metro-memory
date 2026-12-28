import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { forEachNearbyStationPair } from '../../src/lib/nearbyStationPairs.ts'

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const data = (name: string) => read('src/app/(game)/asia/china/china-railway/data/' + name + '.json')

test('China Railway subsets partition the combined map without renumbering stations', () => {
  const registry = read('src/lib/miniCitiesRegistry.json')
  const parent = registry.parents.find((p: { parentSlug: string }) => p.parentSlug === 'china-railway')
  const lines = Object.keys(data('lines'))
  const ids = parent.children.flatMap((c: { includeLines: string[] }) => c.includeLines)
  assert.deepEqual(ids.sort(), lines.sort())
  const routes = data('routes').features
  const points = data('features').features
  const found = new Set<number>()
  const served = new Set<string>()
  for (const p of points) {
    assert.equal(p.id, p.properties.id)
    assert.ok(!found.has(p.id))
    found.add(p.id)
    served.add(p.properties.line)
  }
  for (let id = 0; id < 2090; id++) assert.ok(found.has(id))
  assert.deepEqual([...served].sort(), lines)
  assert.deepEqual(routes.map((r: { properties: { line: string } }) => r.properties.line).sort(), lines)
  for (const child of parent.children) {
    const names = new Set<string>()
    for (const point of points) {
      if (!child.includeLines.includes(point.properties.line)) continue
      for (const name of point.properties.alternate_names) names.add(name)
    }
    const samples = child.slug.endsWith('conventional') ? ['北京', '拉萨', '广州'] : ['北京南', '武汉天河', '上海虹桥']
    for (const sample of samples) assert.ok(names.has(sample), sample)
  }
})

test('longitude sweep preserves radius boundary, duplicate coordinates and input order', () => {
  const points = [
    { lng: 3, lat: 4 }, { lng: -5, lat: 0 }, { lng: 0, lat: 0 },
    { lng: 3, lat: 4 }, { lng: 0, lat: 6 }, { lng: NaN, lat: 0 },
  ]
  const original = [...points]
  const expected: string[] = []
  const actual: string[] = []
  points.forEach((p, i) => points.forEach((q, j) => {
    if (i < j && Math.hypot(p.lng - q.lng, p.lat - q.lat) <= 5) expected.push([i, j].join('-'))
  }))
  forEachNearbyStationPair(points, 5, (p, q) => {
    actual.push([points.indexOf(p), points.indexOf(q)].sort().join('-'))
  })
  assert.deepEqual(actual.sort(), expected.sort())
  assert.deepEqual(points, original)
})

test('Chinese railway badges fit on one line and match their SVG labels', () => {
  const lines = data('lines') as Record<string, {
    badgeLabel: string
    badgeShape: string
    badgeAspectRatio: number
    icon?: string
  }>
  for (const [id, line] of Object.entries(lines)) {
    assert.match(line.badgeLabel, /^[\u3400-\u9fff]{2,4}$/, id)
    assert.equal(line.badgeShape, 'capsule', id)
    assert.ok(line.badgeAspectRatio * 24 >= line.badgeLabel.length * 15 + 10, id)
    if (line.icon) {
      const svg = readFileSync('public/images/asia/china/china-railway/' + line.icon, 'utf8')
      assert.ok(svg.includes('<title>' + line.badgeLabel + '</title>'), id)
    }
  }
})

test('both Taishan stations retain their romanized proper name', async () => {
  const { normalizeChineseStationDisplayName } = await import('../../src/lib/chineseStationNameNormalization.ts')
  for (const name of ['台山', '臺山', '泰山']) {
    const label = 'Taishan (' + name + ')'
    assert.equal(normalizeChineseStationDisplayName(label), label)
    assert.equal(normalizeChineseStationDisplayName('Taishan', name), 'Taishan')
  }
  assert.equal(normalizeChineseStationDisplayName('Xiangshanshan (香山山)'), 'Xiangshan Mountain (香山山)')
})

test('railway labels preserve proper names and explicit directions on every subset', async () => {
  const { stationDisplayNameForMap } = await import('../../src/lib/chineseStationNameNormalization.ts')
  const points = data('features').features
  const expected = [
    'Dandong (丹东)', 'Shanghai Hongqiao (上海虹桥)', 'Taishan (泰山)', 'Taishan (台山)',
    'Haidong (海东)', 'Jiangshan (江山)', 'Shenzhen Pingshan (深圳坪山)',
    'Dandong West (丹东西)', 'Beijing South (北京南)', 'Guangzhou East (广州东)',
  ]
  const names = new Set<string>()
  for (const { properties } of points) {
    assert.equal(stationDisplayNameForMap(properties.name, 'china-railway'), properties.name)
    names.add(properties.name)
  }
  for (const label of expected) assert.ok(names.has(label), label)
  assert.equal(stationDisplayNameForMap('Xiangshanshan (香山山)', 'other'), 'Xiangshan Mountain (香山山)')
})

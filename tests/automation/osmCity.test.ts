import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..')
const { cleanStationName, matches, buildLine, indexOsm, keepStableIds, adoptUnclaimedRoutes } = require(path.join(REPO, 'scripts', 'cities', 'osm-city.js'))

test('station names lose platform and "station" suffixes', () => {
  assert.equal(cleanStationName('Central Station, Platform 3'), 'Central')
  assert.equal(cleanStationName('Flinders Street Railway Station'), 'Flinders Street')
  assert.equal(cleanStationName('Elizabeth Quay Bus Station', ['Bus Station']), 'Elizabeth Quay Bus Station')
  assert.equal(cleanStationName('Perth Underground Platform 2'), 'Perth Underground')
  assert.equal(cleanStationName('Stop 71: RMIT Bundoora Campus'), 'RMIT Bundoora Campus')
  assert.equal(cleanStationName('Stop D6: Flinders Street West'), 'Flinders Street West')
})

test('relation matching uses every rule plus exclude', () => {
  const tags = { route: 'train', network: 'Transperth', name: 'Mandurah Line: Perth → Mandurah' }
  assert.ok(matches({ route: 'train', network: 'transperth', name: 'mandurah' }, tags))
  assert.ok(!matches({ route: 'train', name: 'fremantle' }, tags))
  assert.ok(!matches({ name: 'mandurah', exclude: '→ Mandurah' }, tags))
})

test('a list of match rules accepts a relation that fits any one of them', () => {
  const northern = { route: 'train', operator: 'Northern Trains', name: 'Leeds → Ilkley', '@id': '999' }
  const swr = { route: 'train', operator: 'South Western Railway', name: 'Island Line: Ryde → Shanklin', '@id': '5' }
  const rule = [{ '@id': '^(1|2|3)$' }, { operator: '^Northern' }]
  assert.ok(matches(rule, northern))
  assert.ok(matches(rule, { ...swr, '@id': '2' }))
  assert.ok(!matches(rule, swr))
  // exclude applies to its own rule only
  assert.ok(!matches([{ operator: '^South Western Railway', exclude: 'Island Line' }], swr))
  assert.ok(matches([{ operator: '^South Western Railway', exclude: 'Island Line' }, { name: '^Island Line' }], swr))
  assert.ok(!matches([], northern))
})

test('builds one ordered line from two direction relations, snapping to station names', () => {
  const node = (id: number, lon: number, lat: number, tags = {}) => ({ type: 'node', id, lon, lat, tags })
  const osm = {
    elements: [
      // stations
      node(1, 0, 0, { railway: 'station', name: 'Alpha Station' }),
      node(2, 0.01, 0, { railway: 'station', name: 'Bravo' }),
      node(3, 0.02, 0, { railway: 'station', name: 'Charlie' }),
      node(4, 0.03, 0, { railway: 'station', name: 'Delta' }),
      // stop positions near them (named like platforms)
      node(11, 0.0001, 0, { public_transport: 'stop_position', name: 'Alpha Platform 1' }),
      node(12, 0.0101, 0, { public_transport: 'stop_position', name: 'Bravo Platform 1' }),
      node(13, 0.0201, 0, { public_transport: 'stop_position' }),
      node(14, 0.0301, 0, { public_transport: 'stop_position' }),
      { type: 'way', id: 100, geometry: [0, 0.01, 0.02, 0.03].map((lon) => ({ lon, lat: 0 })), tags: { railway: 'rail' } },
      // outbound skips Bravo; inbound serves all four
      { type: 'relation', id: 1000, tags: { type: 'route', route: 'train', name: 'Test Line: Alpha → Delta' }, members: [
        { type: 'node', ref: 11, role: 'stop' }, { type: 'node', ref: 13, role: 'stop' }, { type: 'node', ref: 14, role: 'stop' }, { type: 'way', ref: 100, role: '' }] },
      { type: 'relation', id: 1001, tags: { type: 'route', route: 'train', name: 'Test Line: Delta → Alpha' }, members: [
        { type: 'node', ref: 14, role: 'stop' }, { type: 'node', ref: 13, role: 'stop' }, { type: 'node', ref: 12, role: 'stop' }, { type: 'node', ref: 11, role: 'stop' }, { type: 'way', ref: 100, role: '' }] },
    ],
  }
  const idx = indexOsm(osm)
  const built = buildLine({ id: 'T', name: 'Test' }, idx.rels, idx, {})
  assert.deepEqual(built.stations.map((s: any) => s.name), ['Delta', 'Charlie', 'Bravo', 'Alpha'])
  assert.deepEqual(built.stations[3].coordinates, [0, 0]) // station node, not stop position
  assert.equal(built.strings.length, 1)
  assert.ok(built.lengthM > 3000 && built.lengthM < 3500)
})

test('derives stations from the track when a route only lists its terminals, and clips to the bbox', () => {
  const node = (id: number, lon: number, lat: number, tags = {}) => ({ type: 'node', id, lon, lat, tags })
  const names = ['Adelaide', 'Bowden', 'Croydon', 'Kilkenny', 'Woodville', 'Outside']
  const osm = {
    elements: [
      ...names.map((n, i) => node(i + 1, 138.5 + i * 0.03, -34.9 + 0.0002, { railway: 'station', name: `${n} Railway Station` })),
      node(50, 138.5 + 0.06, -34.9 + 0.0003, { railway: 'station', name: 'Croydon Heritage Museum', usage: 'tourism' }),
      { type: 'way', id: 100, geometry: [0, 1, 2, 3, 4, 5].map((i) => ({ lon: 138.5 + i * 0.03, lat: -34.9 })), tags: { railway: 'rail' } },
      { type: 'relation', id: 1000, tags: { type: 'route', route: 'train', name: 'Train OUT' }, members: [
        { type: 'node', ref: 1, role: 'stop' }, { type: 'node', ref: 6, role: 'stop' }, { type: 'way', ref: 100, role: '' }] },
    ],
  }
  const idx = indexOsm(osm)
  const spec = { bbox: [-35, 138.45, -34.8, 138.64] }
  const built = buildLine({ id: 'O', name: 'Outer' }, idx.rels, idx, spec)
  assert.deepEqual(built.stations.map((s: any) => s.name), ['Adelaide', 'Bowden', 'Croydon', 'Kilkenny', 'Woodville'])
  for (const line of built.strings) for (const [lon] of line) assert.ok(lon <= 138.64)
})

test('a rebuild keeps every station id and gives new stations the next free one', () => {
  const st = (id: number, line: string, name: string, lon = 0, lat = 0) => ({
    type: 'Feature',
    id,
    geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: { id, name, line, order: 0 },
  })
  const previous = [st(0, 'A', 'Alpha'), st(1, 'A', 'Charlie'), st(2, 'B', 'Delta', 1, 1), st(7, 'B', 'Echo', 2, 2)]
  // Rebuild: "Bravo" is new and sorts between Alpha and Charlie; Delta was
  // renamed in place; Echo moved to line A; every id would shift by position.
  const rebuilt = [
    st(0, 'A', 'Alpha'),
    st(1, 'A', 'Bravo'),
    st(2, 'A', 'Charlie'),
    st(3, 'A', 'Echo', 2, 2),
    st(4, 'B', 'Delta Parkway', 1.001, 1),
  ]
  const out = keepStableIds(rebuilt, previous)
  const idOf = (name: string) => out.find((f: { properties: { name: string } }) => f.properties.name === name).id
  assert.equal(idOf('Alpha'), 0)
  assert.equal(idOf('Charlie'), 1)
  assert.equal(idOf('Delta Parkway'), 2)
  assert.equal(idOf('Echo'), 7)
  assert.equal(idOf('Bravo'), 8)
  for (const f of out) assert.equal(f.properties.id, f.id)
})

test('unclaimed routes through a line\'s unconnected stations are adopted', () => {
  const node = (id: number, lon: number, lat: number, tags = {}) => ({ type: 'node', id, lon, lat, tags })
  const op = { railway: 'station', operator: 'Northern' }
  const osm = {
    elements: [
      node(1, 0, 0, { ...op, name: 'Alpha' }),
      node(2, 0.02, 0, { ...op, name: 'Bravo' }),
      node(3, 0, 0.1, { ...op, name: 'Charlie' }), // far from the claimed track
      node(4, 0.02, 0.1, { ...op, name: 'Delta' }),
      node(5, 0, 0.2, { railway: 'station', operator: 'Other', name: 'Echo' }),
      node(6, 0.02, 0.2, { railway: 'station', operator: 'Other', name: 'Foxtrot' }),
      { type: 'way', id: 100, geometry: [0, 0.02].map((lon) => ({ lon, lat: 0 })), tags: { railway: 'rail' } },
      { type: 'way', id: 101, geometry: [0, 0.02].map((lon) => ({ lon, lat: 0.1 })), tags: { railway: 'rail' } },
      { type: 'way', id: 102, geometry: [0, 0.02].map((lon) => ({ lon, lat: 0.2 })), tags: { railway: 'rail' } },
      { type: 'relation', id: 1000, tags: { type: 'route', route: 'train', operator: 'Northern', name: 'A-B' }, members: [
        { type: 'node', ref: 1, role: 'stop' }, { type: 'node', ref: 2, role: 'stop' }, { type: 'way', ref: 100, role: '' }] },
      // no operator tag: only found by its stops
      { type: 'relation', id: 1001, tags: { type: 'route', route: 'train', name: 'Calder Valley' }, members: [
        { type: 'node', ref: 3, role: 'stop' }, { type: 'node', ref: 4, role: 'stop' }, { type: 'way', ref: 101, role: '' }] },
      // a Tube line stopping at the same-named stations: never adopted
      { type: 'relation', id: 1003, tags: { type: 'route', route: 'subway', name: 'Piccadilly line' }, members: [
        { type: 'node', ref: 3, role: 'stop' }, { type: 'node', ref: 4, role: 'stop' }, { type: 'way', ref: 101, role: '' }] },
      // serves none of this line's stations: left alone
      { type: 'relation', id: 1002, tags: { type: 'route', route: 'train', name: 'Elsewhere' }, members: [
        { type: 'node', ref: 5, role: 'stop' }, { type: 'node', ref: 6, role: 'stop' }, { type: 'way', ref: 102, role: '' }] },
    ],
  }
  const idx = indexOsm(osm)
  const line = { id: 'N', name: 'Northern', stationTags: { operator: '^Northern' } }
  const rels = idx.rels.filter((r: { id: number }) => r.id === 1000)
  const built = buildLine(line, rels, idx, {})
  assert.equal(built.stations.length, 4)
  const adopted = adoptUnclaimedRoutes(built, idx, {}, new Set([1000]))
  assert.deepEqual(adopted.map((r: { id: number }) => r.id), [1001])
  // already claimed by another line: not adopted
  assert.deepEqual(adoptUnclaimedRoutes(built, idx, {}, new Set([1000, 1001])), [])
})

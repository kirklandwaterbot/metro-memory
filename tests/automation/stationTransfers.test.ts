import assert from 'node:assert/strict'
import test from 'node:test'
import { linkStationTransfers } from '../../src/lib/stationTransfers.ts'
import type { DataFeature } from '../../src/lib/types.ts'

function point(id: number, name: string, line: string, extra = {}, lng = 0): DataFeature {
  return {
    type: 'Feature', id,
    geometry: { type: 'Point', coordinates: [lng, 0] },
    properties: { name, line, ...extra },
  }
}

function links(
  points: DataFeature[],
  city = '',
  manual: Parameters<typeof linkStationTransfers>[2] = [],
) {
  const edges = new Set<string>()
  linkStationTransfers(points, city, manual, (a, b) => {
    edges.add([Math.min(a, b), Math.max(a, b)].join('-'))
  })
  return [...edges].sort()
}

test('one-sided connection metadata joins only nearby targets on another line', () => {
  const source = point(1, 'Buji', 'metro', { connections: ['Shenzhen East', 'missing'] })
  const destination = point(2, 'Shenzhen East (深圳东)', 'rail', { alternate_names: ['Shenzhen East'] })
  assert.deepEqual(links([
    source, destination, point(3, 'Shenzhen East', 'metro'),
    point(4, 'Shenzhen East', 'other', {}, 1), point(5, 'Adjacent', 'rail'),
  ]), ['1-2'])
  assert.deepEqual(links([destination, source]), ['1-2'])
  assert.deepEqual(links([source]), [])
})

test('manual selectors respect line filters and prefer the primary label over aliases', () => {
  const points = [
    point(1, 'Tai Koo (太古)', 'ISL', { alternate_names: ['Tai Koo'] }),
    point(2, 'Kornhill (康山)', 'HKT', { short_name: 'Kornhill' }),
    point(3, 'Kornhill', 'other'),
  ]
  const group = [[{ name: 'Tai Koo', line: 'ISL' }, { name: 'Kornhill', line: 'HKT' }]]
  assert.deepEqual(links(points, 'gba', group), ['1-2'])
  assert.deepEqual(links([...points, point(4, 'Kornhill', 'HKT')], 'gba', group), ['1-4'])
})

test('parent groups work on partial maps and stay local to the correct city and line', () => {
  const points = [
    point(1, 'Borovitskaya', 'MOS9'),
    point(2, 'Arbatskaya', 'MOS3'),
    point(3, 'Arbatskaya', 'MOS4'),
  ]
  assert.deepEqual(links(points, 'moscow'), ['1-2'])
  assert.deepEqual(links(points, 'other'), [])
  assert.deepEqual(links(points.slice(1), 'moscow'), [])
})

test('two nearby Pueyrredón stations have distinct transfer partners', () => {
  assert.deepEqual(links([
    point(1, 'Pueyrredón', 'BAB'), point(2, 'Corrientes', 'BAH'),
    point(3, 'Pueyrredón', 'BAD'), point(4, 'Santa Fe - Carlos Jáuregui', 'BAH'),
  ], 'buenos-aires'), ['1-2', '3-4'])
})

test('Humen North only links the intercity stop to Humen Railway Station', () => {
  assert.deepEqual(links([
    point(1, 'Humen Railway Station (虎门火车站)', 'dongguanline2'),
    point(2, 'Humen North (虎门北)', 'prdir_suishen'),
    point(3, 'Humen North (虎门北)', 'dongguanline2'),
  ], 'gba'), ['1-2'])
})

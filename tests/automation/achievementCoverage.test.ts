import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ACHIEVEMENTS, getAchievementForCity } from '../../src/lib/achievements.ts'

test('every city and mini map has its own completion achievement', () => {
  const cities = fs.readFileSync('src/lib/citiesConfig.ts', 'utf8')
  const slugs = Array.from(cities.matchAll(/link:\s*['"]([^'"]+)['"]/g), match =>
    match[1].split('/').filter(Boolean).at(-1)!,
  )
  const registry = JSON.parse(fs.readFileSync('src/lib/miniCitiesRegistry.json', 'utf8'))
  const minis: string[] = registry.parents.flatMap(
    (parent: { children: { slug: string }[] }) => parent.children.map(child => child.slug),
  )
  assert.ok(slugs.length > 0 && minis.length > 0)
  for (const slug of [...slugs, ...minis]) {
    const award = ACHIEVEMENTS[slug]
    assert.ok(award?.title.trim() && award.description.trim(), slug)
    assert.equal(getAchievementForCity(slug, slug), award)
  }
})

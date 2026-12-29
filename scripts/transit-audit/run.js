const fs = require('node:fs')
const path = require('node:path')
const { GAME_ROOT, readJson, listDataCities, loadCityPathMap } = require('../upcoming/lib/city')
const { bboxOfFeatures } = require('../upcoming/lib/geo')
const { queryOverpass } = require('../upcoming/lib/overpass')
const { sleep } = require('../upcoming/lib/http')
const { inventory, query, compare } = require('./compare')

function batch(cities, today = Date.now()) {
  const count = Math.min(cities.length, 20)
  const start = Math.floor(today / 86400000) * count
  return Array.from({ length: count }, (_, i) => cities[(start + i) % cities.length])
}

function source(slug, rel) {
  const dir = path.join(GAME_ROOT, rel, 'data')
  const base = fs.existsSync(path.join(dir, 'full/features.json')) ? path.join(dir, 'full') : dir
  const data = readJson(path.join(base, 'features.json'))
  const meta = readJson(path.join(base, 'lines.json'))
  const spec = readJson('city-specs/' + slug + '.json')
  const tracks = readJson('data-sources/' + slug + '/osm-relation-tracks.json')
  const lines = inventory(data.features, meta, spec, tracks)
  if (!lines.length) throw Error('No mapped stations')
  return { lines, q: query(lines, bboxOfFeatures(data.features)) }
}

function safe(value) {
  return String(value).replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 180)
    .replace(/[^\p{L}\p{N} .,-]/gu, c => '&#' + c.codePointAt(0) + ';')
}

function summary(results) {
  const findings = results.reduce((n, r) => n + (r.findings?.length || 0), 0)
  const total = results.reduce((n, r) => n + (r.compared || 0), 0)
  const rows = ['# Transit change review', '', findings + ' candidates across ' + results.length +
    ' maps scanned. ' + total + ' lines compared. See the JSON artifact for all details.', '',
    'Source — [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Check against operator notices before editing. Missing coverage does not confirm a closure.', '']
  for (const r of results) {
    rows.push('## ' + safe(r.slug))
    if (r.error) {
      rows.push('Scan unavailable — ' + safe(r.error))
      continue
    }
    rows.push(r.compared + ' lines compared, ' + r.skipped.length + ' unmatched or incomplete.')
    for (const f of r.findings.slice(0, 25)) {
      const link = f.node ? 'node/' + Number(f.node) : 'relation/' + Number(f.relation)
      rows.push('- **' + safe(f.kind) + '** · ' + safe(f.name) + ' (' + safe(f.line) + ') — ' +
        safe(f.detail) + ' [OSM](https://www.openstreetmap.org/' + link + ')')
    }
    if (r.findings.length > 25) rows.push('More candidates in the artifact.')
  }
  return rows.join('\n') + '\n'
}

async function main() {
  const map = loadCityPathMap()
  const cities = listDataCities()
  const selected = (process.argv[2] || process.env.AUDIT_CITIES || '').split(',').map(s => s.trim()).filter(Boolean)
  if (selected.length > 20 || selected.some(s => !cities.includes(s))) throw Error('Choose up to 20 parent city slugs')
  const results = []
  for (const slug of selected.length ? new Set(selected) : batch(cities)) {
    if (results.length) await sleep(3000)
    console.log('Checking ' + slug)
    try {
      const { lines, q } = source(slug, map[slug])
      const json = await queryOverpass(q, { retries: 2, deadline: Date.now() + 110000 })
      const result = compare(lines, json)
      results.push({ slug, osmTimestamp: json.osm3s?.timestamp_osm_base, ...result })
      if (result.findings.length) console.log('::warning::' + slug + ' — ' + result.findings.length + ' transit changes to review')
    } catch (err) {
      results.push({ slug, error: err.message })
      console.log('::warning::' + slug + ' — comparison unavailable')
    }
  }
  fs.writeFileSync('transit-audit.json', JSON.stringify({ scannedAt: new Date(), results }, null, 2) + '\n')
  const report = summary(results)
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report)
  else console.log(report)
  if (!results.some(r => r.compared || r.findings?.length)) process.exitCode = 1
}

if (require.main === module) main().catch(err => { console.error(err); process.exitCode = 1 })
module.exports = { source, summary, batch }

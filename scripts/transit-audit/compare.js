const { haversine } = require('../upcoming/lib/geo')
const { stationKeys, namesOverlap, keysForNames, normalizeLineText } = require('../upcoming/lib/names')
const { stateOf } = require('../upcoming/lib/overpass')

const modes = 'subway|tram|light_rail|monorail|funicular|train'
const rail = new RegExp('^(' + modes + ')$')
const valid = xy => Array.isArray(xy) && xy.length >= 2 && xy.slice(0, 2).every(Number.isFinite)

// Compare accented Korean syllables before NFKD decomposes the station suffix.
const expansions = {
  av: 'avenue', ave: 'avenue', st: 'street', hts: 'heights', ctr: 'center',
  sq: 'square', mt: 'mount', rd: 'road', blvd: 'boulevard', pkwy: 'parkway',
  e: 'east', w: 'west', n: 'north', s: 'south', pl: 'place', jct: 'junction',
  expy: 'expressway', ft: 'fort', pk: 'park',
}

function aliases(names) {
  const variants = names.flatMap(name => {
    const base = name.normalize('NFC').replace(/역$/u, '').replace(/,\s*[A-Z]{2}$/, '')
    const expanded = base.toLowerCase().replace(/\b(\d+)(?:st|nd|rd|th)\b/g, '$1')
      .replace(/\b[a-z]+\b/g, word => Object.hasOwn(expansions, word) ? expansions[word] : word)
    return [name, base, expanded, base.replace(/\bSt\.?$/i, 'Street'), base.replace(/^St\. /, 'Saint ')]
  })
  return keysForNames(variants)
}

function inventory(features, lines, spec, tracks) {
  const map = new Map()
  for (const { properties: p, geometry } of features) {
    if (!p?.line || !p.name || !valid(geometry?.coordinates)) continue
    const id = p.line
    if (!map.has(id)) {
      const rule = spec?.lines?.find(l => l.id === id)
      const pattern = rule?.match?.['@id']
      const ids = new Set(tracks?.lines?.[id] || [])
      if (typeof pattern === 'string' && /^\^?\(?\d+(\|\d+)*\)?\$?$/.test(pattern)) {
        for (const n of pattern.match(/\d+/g)) ids.add(Number(n))
      }
      const name = lines?.[id]?.name || rule?.name || id
      map.set(id, { id, name, ref: normalizeLineText(name), ids, stops: [] })
    }
    map.get(id).stops.push({ name: p.name, order: p.order, keys: new Set([...stationKeys(p), ...aliases([p.name])]), xy: geometry.coordinates })
  }
  return [...map.values()]
}

function query(lines, bbox, pinnedOnly = false) {
  const [s, w, n, e] = bbox
  const ids = [...new Set(lines.flatMap(l => [...l.ids]))].filter(Number.isSafeInteger)
  const filter = '["type"="route"]["route"~"^(' + modes + ')$"]'
  // Avoid continental bounding boxes for intercity and regional maps.
  const samples = new Set()
  if ((n - s) * (e - w) > 0.55) {
    for (const { stops } of lines) {
      for (const fraction of [0.2, 0.8]) {
        const { xy: [lon, lat] } = stops[Math.floor(stops.length * fraction)]
        samples.add('node(around:400,' + lat + ',' + lon + ')["railway"~"^(stop|station|halt|tram_stop)$"];')
      }
    }
  }
  const source = samples.size
    ? '(' + [...samples].join('') + ')->.anchors; rel(bn.anchors)' + filter
    : 'rel' + filter + '(' + bbox.join(',') + ')'
  const pinned = ids.length ? 'rel(id:' + ids.join(',') + ');' : ''
  const select = pinnedOnly ? '(' + pinned + ')' : source + '->.local;(.local;' + pinned + ')'
  return '[out:json][timeout:50];' + select + '->.routes;' +
    '.routes out body;node(r.routes);out body;' +
    (lines.length <= 5 && !samples.size ? 'way(r.routes:"platform");out center;' : '')
}

function parse(json) {
  if (json?.remark || !json?.elements?.length) throw Error('Empty or partial Overpass response')
  const objects = new Map(json.elements.map(x => [x.type + x.id, x]))
  const routes = []
  for (const { type, id, members, tags } of json.elements) {
    if (type !== 'relation' || !rail.test(tags?.route) || stateOf(tags) !== 'operational') continue
    const stops = []
    let complete = true
    const platforms = new Map()
    const entries = members || []
    for (const [i, m] of entries.entries()) {
      if (m.role === 'platform') platforms.set(i, objects.get(m.type + m.ref))
    }
    const platformOnly = platforms.size && !entries.some(m => m.role?.startsWith('stop'))
    for (const [i, m] of entries.entries()) {
      if (platformOnly ? m.role !== 'platform' :
        !/^stop(_entry_only|_exit_only)?$/.test(m.role) && !(m.type === 'node' && !m.role)) continue
      let node = objects.get(m.type + m.ref)
      if (node && !node.tags?.name && m.role === 'stop' && platforms.get(i + 1)?.tags?.name) {
        node = platforms.get(i + 1)
      }
      const t = node?.tags || {}
      if (!m.role && node && !/^(station|stop|halt|tram_stop)$/.test(t.railway)) continue
      const xy = [node?.lon ?? node?.center?.lon, node?.lat ?? node?.center?.lat]
      const names = Object.entries(t).filter(([k]) => /^(name(:.+)?|alt_name|official_name|short_name)$/.test(k))
        .flatMap(([, value]) => value.split(';')).filter(Boolean)
      if (!names.length || !valid(xy)) {
        complete = false
        continue
      }
      if (stateOf(t) === 'operational') stops.push({ name: t.name || names[0], xy, keys: aliases(names), node: node.type === 'node' ? node.id : undefined })
    }
    routes.push({ id, tags, stops, complete: complete && stops.length >= 2 })
  }
  if (!routes.some(r => r.complete)) throw Error('No complete named route stop lists')
  return routes
}

// Prefer names (including native aliases) before checking for a rename at the same site.
function nearest(stop, candidates) {
  let best
  for (const candidate of candidates) {
    if (Math.abs(stop.xy[1] - candidate.xy[1]) > 0.019) continue
    const distance = haversine(stop.xy, candidate.xy)
    const same = namesOverlap(stop.keys, candidate.keys) || (distance < 350 && /, [A-Z]{2}$/.test(candidate.name) &&
      [...stop.keys].some(a => a.length >= 5 && [...candidate.keys].some(b =>
        b.length >= 5 && (a.startsWith(b + ' ') || b.startsWith(a + ' ')))))
    if (distance > (same ? 2000 : 85)) continue
    const score = distance + (same ? 0 : 2100)
    if (!best || score < best.score) best = { candidate, score, same, distance }
  }
  return best
}

function compare(lines, json) {
  const routes = parse(json)
  const matches = new Map(lines.map(l => [l, []]))
  const unknown = []
  const findings = []
  const skipped = []
  const network = r => [r.tags.route, r.tags.network || r.tags.operator].join('/')
  for (const r of routes) {
    const pinned = lines.filter(l => l.ids.has(r.id))
    if (pinned.length) {
      for (const l of pinned) matches.get(l).push(r)
      continue
    }
    if (!r.complete) continue
    const ref = normalizeLineText(r.tags.ref)
    const scores = []
    for (const l of lines) {
      if (l.ids.size) continue
      const hits = new Set(r.stops.map(s => nearest(s, l.stops)?.candidate).filter(Boolean)).size
      const ratio = hits / Math.max(l.stops.length, r.stops.length)
      const named = ref && ref === l.ref
      if (hits >= 2 && (named ? ratio >= 0.35 : hits >= 3 && ratio >= 0.75)) {
        scores.push({ l, score: ratio + (named ? 1 : 0) })
      }
    }
    scores.sort((a, b) => b.score - a.score)
    if (!scores.length) unknown.push(r)
    else if (!scores[1] || scores[0].score - scores[1].score > 0.08) matches.get(scores[0].l).push(r)
  }
  const networks = new Set()
  for (const [line, group] of matches) {
    const report = (kind, detail, relation, node) => findings.push({ line: line.id, name: line.name, kind, detail, relation, node })
    const missing = [...line.ids].filter(id => !group.some(r => r.id === id))
    for (const id of missing) report('Missing route relation', 'Check for replacement or discontinued service', id)
    if (!group.length || missing.length || group.some(r => !r.complete)) {
      skipped.push(line.id)
      continue
    }
    const stops = []
    for (const r of group) {
      if (r.tags.network || r.tags.operator) networks.add(network(r))
      for (const stop of r.stops) {
        if (!stops.some(s => namesOverlap(stop.keys, s.keys) && haversine(stop.xy, s.xy) < 250)) {
          stops.push({ ...stop, relation: r.id })
        }
      }
    }
    const pairs = stops.map(s => nearest(s, line.stops))
    const covered = new Set(pairs.map(p => p?.candidate).filter(Boolean))
    if (covered.size < 2 || covered.size < line.stops.length * 0.65 || covered.size < stops.length * 0.55) {
      report('Route mismatch', covered.size + ' of ' + line.stops.length + ' game stops matched. Check route alignment and source coverage', group[0].id)
      skipped.push(line.id)
      continue
    }
    // Compare only simple, fully matched paths. Either direction is valid.
    const ordered = line.stops.map(s => s.order)
    if (ordered.every(Number.isFinite) && new Set(ordered).size === ordered.length) {
      for (const r of group) {
        if (r.stops.length !== ordered.length || r.tags.roundtrip === 'yes') continue
        const seq = r.stops.map(s => nearest(s, line.stops)?.candidate)
        if (seq.includes(undefined) || new Set(seq).size !== seq.length) continue
        const sorted = [...seq].sort((a, b) => a.order - b.order)
        if (seq[0] === sorted.at(-1)) sorted.reverse()
        if (seq[0] !== sorted[0] || seq.at(-1) !== sorted.at(-1)) continue
        const i = seq.findIndex((s, j) => s !== sorted[j])
        if (i < 0) continue
        report('Changed stop order', 'After ' + seq[i - 1].name + ', expected ' + sorted[i].name + ', found ' + seq[i].name, r.id)
        break
      }
    }
    for (const [i, s] of stops.entries()) {
      const p = pairs[i]
      if (!p) report('Additional stop', s.name, s.relation, s.node)
      else if (!p.same) report('Possible rename', p.candidate.name + ' → ' + s.name, s.relation, s.node)
      else if (p.distance > 300) report('Possible relocation', s.name + ' (' + Math.round(p.distance) + ' m)', s.relation, s.node)
    }
    for (const s of line.stops) {
      if (!covered.has(s) && !nearest(s, stops)) report('Stop absent from route', s.name, group[0].id)
    }
  }
  for (const r of unknown) {
    const ref = normalizeLineText(r.tags.ref)
    // Intercity refs often identify individual trains, not the service.
    if (r.tags.route === 'train' && /^\d+$/.test(ref)) continue
    if (!ref || !networks.has(network(r)) || lines.some(l => l.ref === ref)) continue
    if (routes.some(other => !unknown.includes(other) && network(other) === network(r) && normalizeLineText(other.tags.ref) === ref)) continue
    if (r.stops.length < 3 || !r.stops.some(s => lines.some(l => nearest(s, l.stops)))) continue
    if (findings.some(f => f.kind === 'Possible new route' && f.line === r.tags.ref)) continue
    findings.push({ kind: 'Possible new route', line: r.tags.ref, name: r.tags.network || r.tags.operator, detail: r.tags.name || r.tags.ref, relation: r.id })
  }
  return { findings, skipped, compared: lines.length - skipped.length }
}

module.exports = { inventory, query, compare }

// OpenStreetMap research via the Overpass API (free, no key).
//
// Finds stations that are under construction, planned with an opening date,
// recently opened, or already tracked (by id, so we notice when OSM mappers flip
// them to operational). For each candidate it also returns nearby route
// relations / track ways so we can work out which line it belongs to.

const { fetchWithTimeout, sleep } = require('./http')
const { parseLooseDate } = require('./dates')

const ENDPOINTS = (
  process.env.UPCOMING_OVERPASS_ENDPOINTS ||
  'https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://overpass.private.coffee/api/interpreter'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const RAIL_ROUTES = new Set([
  'subway',
  'light_rail',
  'train',
  'tram',
  'monorail',
  'railway',
  'funicular',
])

/**
 * @param {number[]} bbox [minLat, minLon, maxLat, maxLon]
 * @param {{ knownIds?: string[], today: string }} opts knownIds like "node/123"
 */
function buildQuery(bbox, { knownIds = [], today }) {
  const [s, w, n, e] = bbox.map((v) => Number(v.toFixed(5)))
  const year = Number(today.slice(0, 4))
  const recentStart = `^(${year - 1}|${year})`
  const byType = { node: [], way: [], relation: [] }
  for (const id of knownIds) {
    const [type, num] = id.split('/')
    if (byType[type] && /^\d+$/.test(num)) byType[type].push(num)
  }
  const known = Object.entries(byType)
    .filter(([, ids]) => ids.length)
    .map(([type, ids]) => `  ${type === 'relation' ? 'rel' : type}(id:${ids.join(',')});`)
    .join('\n')

  return `[out:json][timeout:180][bbox:${s},${w},${n},${e}];
(
  nwr["railway"="construction"]["construction:railway"~"^(station|halt|stop|tram_stop)$"];
  nwr["construction:railway"~"^(station|halt|tram_stop)$"];
  nwr["railway"~"^(station|halt|tram_stop)$"]["construction"];
  nwr["public_transport"="station"]["construction"];
  nwr["construction:public_transport"="station"];
  nwr["railway"~"^(station|halt|tram_stop)$"]["opening_date"];
  nwr["public_transport"="station"]["opening_date"];
  nwr["proposed:railway"~"^(station|halt)$"]["opening_date"];
  nwr["railway"~"^(station|halt|tram_stop)$"]["start_date"~"${recentStart}"];
)->.cands;
(
.cands;
${known}
)->.cands;
foreach.cands->.c(
  make mm_sep part="candidate"; out;
  .c out center;
  rel(bn.c)["type"="route"]; out tags;
  make mm_sep part="stops"; out;
  (
    node(around.c:150)["public_transport"="stop_position"];
    node(around.c:150)["railway"="stop"];
  )->.stops;
  .stops out tags;
  rel(bn.stops)["type"="route"]; out tags;
  make mm_sep part="ways"; out;
  way(around.c:40)["railway"~"^(construction|subway|light_rail|rail|tram|monorail|narrow_gauge|proposed)$"]->.ways;
  .ways out tags;
  rel(bw.ways)["type"="route"]; out tags;
);`
}

function stateOf(tags) {
  if (
    tags.railway === 'construction' ||
    tags['construction:railway'] ||
    tags['construction:public_transport'] ||
    (tags.construction && tags.construction !== 'no')
  ) {
    return 'construction'
  }
  if (tags.railway === 'proposed' || tags['proposed:railway'] || tags['proposed:public_transport']) {
    return 'proposed'
  }
  if (tags.railway === 'abandoned' || tags.railway === 'disused' || tags['disused:railway']) {
    return 'disused'
  }
  return 'operational'
}

function kindOf(tags) {
  const st = tags.station || tags['construction:station'] || ''
  if (st === 'subway' || tags.subway === 'yes') return 'subway'
  if (st === 'light_rail' || tags.light_rail === 'yes') return 'light_rail'
  if (st === 'monorail' || tags.monorail === 'yes') return 'monorail'
  if (
    tags.railway === 'tram_stop' ||
    tags['construction:railway'] === 'tram_stop' ||
    tags.tram === 'yes'
  ) {
    return 'tram'
  }
  if (st === 'funicular') return 'funicular'
  return 'rail'
}

function lineTagEvidence(tags, weight) {
  const out = []
  for (const key of ['line', 'subway:line', 'route_ref', 'railway:ref:lines', 'lines']) {
    if (!tags[key]) continue
    for (const part of String(tags[key]).split(/[;,]/)) {
      const v = part.trim()
      if (v) out.push({ text: v, ref: v, weight })
    }
  }
  return out
}

function relationEvidence(tags, weight) {
  if (!RAIL_ROUTES.has(tags.route)) return []
  return [
    {
      text: [tags.name, tags['name:en']].filter(Boolean).join(' '),
      ref: tags.ref || null,
      colour: tags.colour || tags.color || null,
      weight,
    },
  ]
}

/**
 * Turns an Overpass JSON response into candidate records.
 * Elements arrive as: sep(candidate), the candidate (with coordinates), its own
 * route relations, sep(stops), nearby stop positions + their routes, sep(ways),
 * nearby track ways + their routes.
 */
function parseResponse(json, { today, keepRefs = new Set() }) {
  const elements = Array.isArray(json?.elements) ? json.elements : []
  const candidates = []
  let current = null
  let part = null

  for (const el of elements) {
    if (el.type === 'mm_sep') {
      part = el.tags?.part
      if (part === 'candidate') current = null
      continue
    }
    const tags = el.tags || {}
    if (part === 'candidate' && !current) {
      const lat = el.lat ?? el.center?.lat
      const lon = el.lon ?? el.center?.lon
      if (typeof lat !== 'number' || typeof lon !== 'number') continue
      current = {
        source: 'osm',
        ref: `osm:${el.type}/${el.id}`,
        url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
        coordinates: [lon, lat],
        tags,
        names: collectNames(tags),
        state: stateOf(tags),
        kind: kindOf(tags),
        opening: parseLooseDate(tags.opening_date || tags['construction:opening_date'], 'osm'),
        started: tags.start_date ? parseLooseDate(tags.start_date, 'osm') : null,
        lineEvidence: lineTagEvidence(tags, 3),
      }
      candidates.push(current)
      continue
    }
    if (!current) continue
    if (part === 'candidate' && el.type === 'relation') {
      current.lineEvidence.push(...relationEvidence(tags, 3))
    } else if (part === 'stops') {
      if (el.type === 'relation') current.lineEvidence.push(...relationEvidence(tags, 2))
      else current.lineEvidence.push(...lineTagEvidence(tags, 2))
    } else if (part === 'ways') {
      if (el.type === 'relation') current.lineEvidence.push(...relationEvidence(tags, 1))
      else if (el.type === 'way') {
        const text = [tags.name, tags['name:en'], tags.description].filter(Boolean).join(' ')
        if (text || tags.ref) current.lineEvidence.push({ text, ref: tags.ref || null, weight: 1 })
        current.lineEvidence.push(...lineTagEvidence(tags, 1))
      }
    }
  }

  // Keep candidates that matter now: under construction / proposed with a date,
  // operational ones whose opening date is in the future or within the last
  // year, or whose start_date is this or last year.
  const year = Number(today.slice(0, 4))
  return candidates.filter((c) => {
    if (keepRefs.has(c.ref)) return true // tracked: always report its current state
    if (c.state === 'construction' || c.state === 'proposed') return true
    if (c.state === 'disused') return true // reported so tracked entries can be closed out
    const openYear = c.opening?.date ? Number(c.opening.date.slice(0, 4)) : null
    const startYear = c.started?.date ? Number(c.started.date.slice(0, 4)) : null
    return (openYear && openYear >= year - 1) || (startYear && startYear >= year - 1)
  })
}

function collectNames(tags) {
  const names = {}
  for (const [k, v] of Object.entries(tags)) {
    if (k === 'name' || k.startsWith('name:') || k === 'official_name' || k === 'alt_name') {
      if (typeof v === 'string' && v.trim()) names[k] = v.trim()
    }
  }
  return names
}

const ATTEMPT_TIMEOUT_MS = 200000
let nextEndpoint = 0 // rotates across calls so retries spread over the mirrors

/**
 * Runs one Overpass query, trying up to `retries` mirrors. Never waits past
 * `deadline` (ms since epoch). A reply that ran out of server time is an
 * error, not data: Overpass still answers 200 with whatever it had, and a
 * partial answer would make tracked stations look deleted.
 */
async function queryOverpass(query, { retries = ENDPOINTS.length, deadline = Infinity } = {}) {
  let lastError = null
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const left = deadline - Date.now()
    if (left < 30000) {
      lastError = lastError || new Error('Overpass: out of time for this city')
      break
    }
    const endpoint = ENDPOINTS[nextEndpoint++ % ENDPOINTS.length]
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
        },
        Math.min(ATTEMPT_TIMEOUT_MS, left),
      )
      if (res.ok) {
        const json = await res.json()
        if (json?.remark && /error|timed out|out of memory/i.test(json.remark)) {
          throw new Error(`Overpass ${endpoint}: ${String(json.remark).trim().slice(0, 200)}`)
        }
        return json
      }
      lastError = new Error(`Overpass ${endpoint} HTTP ${res.status}`)
      if (res.status === 400) {
        const body = await res.text().catch(() => '')
        throw new Error(`Overpass rejected query: ${body.slice(0, 400)}`)
      }
      if (attempt < retries - 1) await sleep(res.status === 429 || res.status === 504 ? 15000 : 4000)
    } catch (error) {
      if (isRejected(error)) throw error
      lastError =
        error?.name === 'AbortError' || /aborted/i.test(error?.message || '')
          ? new Error(`Overpass ${endpoint} timed out`)
          : error
      if (attempt < retries - 1) await sleep(4000)
    }
  }
  throw lastError || new Error('Overpass failed')
}

const isRejected = (error) => String(error?.message || '').startsWith('Overpass rejected')

/**
 * Splits a bbox into four quadrants that overlap by `overlap` degrees, so a
 * station near a seam still sees the stops and tracks around it.
 */
function splitBbox([s, w, n, e], overlap = 0.01) {
  const midLat = (s + n) / 2
  const midLon = (w + e) / 2
  return [
    [s, w, midLat + overlap, midLon + overlap],
    [s, midLon - overlap, midLat + overlap, e],
    [midLat - overlap, w, n, midLon + overlap],
    [midLat - overlap, midLon - overlap, n, e],
  ]
}

/** Keeps one record per OSM element, preferring the copy with more line evidence. */
function mergeCandidates(list) {
  const byRef = new Map()
  for (const c of list) {
    const prev = byRef.get(c.ref)
    if (!prev || c.lineEvidence.length > prev.lineEvidence.length) byRef.set(c.ref, c)
  }
  return [...byRef.values()]
}

/**
 * Researches a city's bbox. Big, rail-dense areas (Karlsruhe's tram-train
 * network is ~100 x 110 km) can make the whole-area query too slow for the
 * public servers, so when an area fails it is split into quadrants and each is
 * queried on its own, down to `maxDepth` levels. Areas that answer quickly stay
 * in one request. Any piece that still fails fails the whole city, so a
 * partial result is never mistaken for a complete one.
 *
 * @returns {Promise<object[]>} parsed candidates, as parseResponse returns them
 */
async function queryArea(bbox, { knownIds = [], today, keepRefs = new Set(), deadline = Infinity, maxDepth = 2 }, depth = 0) {
  const leaf = depth >= maxDepth
  try {
    const json = await queryOverpass(buildQuery(bbox, { knownIds, today }), {
      // Splitting is cheaper than retrying a query that is simply too big;
      // only the smallest pieces get the full set of mirrors.
      retries: leaf ? ENDPOINTS.length : 1,
      deadline,
    })
    return parseResponse(json, { today, keepRefs })
  } catch (error) {
    if (leaf || isRejected(error) || deadline - Date.now() < 30000) throw error
    const results = []
    for (const part of splitBbox(bbox)) {
      results.push(...(await queryArea(part, { knownIds, today, keepRefs, deadline, maxDepth }, depth + 1)))
    }
    return mergeCandidates(results)
  }
}

module.exports = {
  buildQuery,
  parseResponse,
  queryOverpass,
  queryArea,
  splitBbox,
  mergeCandidates,
  stateOf,
  kindOf,
}

const path = require('path')
const fs = require('fs/promises')
const fg = require('fast-glob')

const SOURCE_ROOT = path.join(process.cwd(), 'src', 'app', '(game)')
const DEST_ROOT = path.join(process.cwd(), 'public', 'city-data')
const SPLIT_RESOURCE_EXPORT_SLUGS = new Set(['nyc'])
const MINI_CITY_REGISTRY_PATH = path.join(
  process.cwd(),
  'src',
  'lib',
  'miniCitiesRegistry.json',
)
const NYC_GRAND_CENTRAL_GEOJSON_PATH = path.join(
  process.cwd(),
  'src',
  'app',
  '(game)',
  'north-america',
  'usa',
  'nyc',
  'data',
  'grand central.geojson',
)

async function ensureDestDir() {
  await fs.mkdir(DEST_ROOT, { recursive: true })
}

function getSlugFromMatch(relPath) {
  // relPath looks like "north-america/usa/city-slug/data/routes.json"
  const segments = relPath.split('/')
  return segments[segments.length - 3]
}

// These maps used a repeating synthetic palette. Keep tracks and generated
// two-fill badges aligned with lines.json in both parent and mini exports.
const generatedRailMaps = new Set([
  'europe/germany/ice',
  'africa/south-africa/metrorail',
  'asia/north-korea/korean-state-railway',
  'asia/china/china-railway',
])

async function syncRailColors(baseDir, routes) {
  const city = path.relative(SOURCE_ROOT, path.dirname(baseDir)).split(path.sep).join('/')
  if (!generatedRailMaps.has(city)) return
  const lines = JSON.parse(await fs.readFile(path.join(baseDir, 'lines.json'), 'utf8'))
  for (const { properties } of routes.features) {
    const line = lines[properties.line]
    if (line) properties.color = line.color
  }
  for (const line of Object.values(lines)) {
    if (!/^(ICE|MR|CR)\w+\.svg$/.test(line.icon)) continue
    const file = path.join('public', 'images', city, line.icon)
    const svg = await fs.readFile(file, 'utf8').catch(err => {
      if (err.code !== 'ENOENT') throw err
    })
    if (!svg) continue
    const fills = svg.match(/fill="#[a-f0-9]{6}"/gi)
    if (fills?.length !== 2) continue
    let index = 0
    const colors = [line.backgroundColor, line.textColor]
    const updated = svg.replace(/fill="#[a-f0-9]{6}"/gi, () => `fill="${colors[index++]}"`)
    if (svg !== updated) await fs.writeFile(file, updated)
  }
}

async function buildCityPayload(baseDir) {
  const featuresPath = path.join(baseDir, 'features.json')
  const routesPath = path.join(baseDir, 'routes.json')

  const [featuresRaw, routesRaw] = await Promise.all([
    fs.readFile(featuresPath, 'utf-8'),
    fs.readFile(routesPath, 'utf-8'),
  ])

  const routes = JSON.parse(routesRaw)
  // The archived NYC geometry also contains retired services.
  const nycData = path.join(SOURCE_ROOT, 'north-america', 'usa', 'nyc', 'data')
  if (baseDir === nycData || baseDir === path.join(nycData, 'full')) {
    const lines = JSON.parse(await fs.readFile(path.join(nycData, 'lines.json'), 'utf8'))
    routes.features = routes.features.filter(route => Object.hasOwn(lines, route.properties.line))
  }
  await syncRailColors(baseDir, routes)
  return {
    features: JSON.parse(featuresRaw),
    routes,
  }
}

function normalizeNycSirExpressGeometry(payload) {
  const routes = Array.isArray(payload?.routes?.features)
    ? payload.routes.features
    : null

  if (!routes) {
    return payload
  }

  const local = routes.filter(
    (feature) => feature?.properties?.line === 'NewYorkSubwaySI',
  )
  const express = routes.filter(
    (feature) => feature?.properties?.line === 'NewYorkSubwaySIExpress',
  )

  if (local.length === 0 || local.length !== express.length) {
    return payload
  }

  for (let index = 0; index < express.length; index += 1) {
    express[index].geometry = JSON.parse(JSON.stringify(local[index].geometry))
  }

  return payload
}

async function writePayloadFiles(slug, payload) {
  const combinedPath = path.join(DEST_ROOT, `${slug}.json`)
  await fs.writeFile(combinedPath, JSON.stringify(payload))

  let written = 1

  if (SPLIT_RESOURCE_EXPORT_SLUGS.has(slug)) {
    await Promise.all([
      fs.writeFile(
        path.join(DEST_ROOT, `${slug}-features.json`),
        JSON.stringify(payload.features),
      ),
      fs.writeFile(
        path.join(DEST_ROOT, `${slug}-routes.json`),
        JSON.stringify(payload.routes),
      ),
    ])
    written += 2
  }

  return written
}

async function buildParentPayloadFromRegistryPath(parentPath) {
  const primaryDir = path.join(SOURCE_ROOT, parentPath, 'data')
  const fullDir = path.join(primaryDir, 'full')

  try {
    return await buildCityPayload(primaryDir)
  } catch (primaryError) {
    return buildCityPayload(fullDir)
  }
}

function filterPayloadByLines(payload, includeLines) {
  const lineSet = new Set(includeLines)
  return {
    features: {
      ...payload.features,
      features: payload.features.features.filter((feature) =>
        lineSet.has(feature?.properties?.line),
      ),
    },
    routes: {
      ...payload.routes,
      features: payload.routes.features.filter((feature) =>
        lineSet.has(feature?.properties?.line),
      ),
    },
  }
}

async function loadNycLirrGrandCentralBranchSegments() {
  const raw = await fs.readFile(NYC_GRAND_CENTRAL_GEOJSON_PATH, 'utf-8')
  const geojson = JSON.parse(raw)
  const features = Array.isArray(geojson?.features) ? geojson.features : []

  return features
    .filter(
      (feature) =>
        feature?.geometry?.type === 'LineString' &&
        feature?.properties?.operator === 'Long Island Rail Road' &&
        feature?.properties?.name === 'Grand Central Branch' &&
        feature?.properties?.usage === 'main',
    )
    .map((feature) => feature.geometry.coordinates)
    .filter(
      (coordinates) =>
        Array.isArray(coordinates) &&
        coordinates.length >= 2 &&
        coordinates.every(
          (point) =>
            Array.isArray(point) &&
            typeof point[0] === 'number' &&
            typeof point[1] === 'number',
        ),
    )
}

const samePoint = (left, right) =>
  Array.isArray(left) &&
  Array.isArray(right) &&
  left[0] === right[0] &&
  left[1] === right[1]

const sameSegment = (left, right) =>
  Array.isArray(left) &&
  Array.isArray(right) &&
  left.length === right.length &&
  left.every((point, index) => samePoint(point, right[index]))

function normalizeRouteSegments(feature) {
  const coordinates = Array.isArray(feature?.geometry?.coordinates)
    ? feature.geometry.coordinates
    : []
  if (coordinates.length === 0) {
    return []
  }

  if (
    Array.isArray(coordinates[0]) &&
    typeof coordinates[0][0] === 'number' &&
    typeof coordinates[0][1] === 'number'
  ) {
    return [coordinates]
  }

  return coordinates
}

function removeNycLirrGrandCentralTerminalRoutes(
  payload,
  grandCentralBranchSegments,
) {
  const grandCentralBranchLineSet = new Set([
    'LIRRBabylon',
    'LIRRBelmont',
    'LIRRFarRockaway',
    'LIRRHempstead',
    'LIRRLongBeach',
    'LIRRPortJefferson',
    'LIRRPortWashington',
    'LIRRRonkonkoma',
    'LIRRWestHempstead',
  ])
  const inGrandCentralArea = (point) => {
    if (!Array.isArray(point) || point.length < 2) {
      return false
    }

    const [lng, lat] = point
    return lng > -73.985 && lng < -73.968 && lat > 40.745 && lat < 40.766
  }

  return {
    ...payload,
    routes: {
      ...payload.routes,
      features: payload.routes.features.map((feature) => {
        const line = feature?.properties?.line
        const coordinates = normalizeRouteSegments(feature)

        if (grandCentralBranchLineSet.has(line)) {
          return {
            ...feature,
            geometry: {
              ...feature.geometry,
              type: 'MultiLineString',
              coordinates: coordinates.filter(
                (segment) =>
                  !grandCentralBranchSegments.some((branchSegment) =>
                    sameSegment(segment, branchSegment),
                  ),
              ),
            },
          }
        }

        if (line !== 'LIRRAtlantic') {
          return feature
        }

        const cleanedCoordinates = coordinates.filter(
          (segment) =>
            Array.isArray(segment) && !segment.some(inGrandCentralArea),
        )
        const missingBranchSegments = grandCentralBranchSegments.filter(
          (branchSegment) =>
            !cleanedCoordinates.some((segment) =>
              sameSegment(segment, branchSegment),
            ),
        )

        return {
          ...feature,
          geometry: {
            ...feature.geometry,
            type: 'MultiLineString',
            coordinates: [...missingBranchSegments, ...cleanedCoordinates],
          },
        }
      }),
    },
  }
}

async function main() {
  await ensureDestDir()

  const matches = await fg('**/data/routes.json', {
    cwd: SOURCE_ROOT,
    dot: false,
  })

  let written = 0
  const payloadsBySlug = new Map()

  for (const relPath of matches) {
    if (relPath.includes('_placeholder')) continue

    const slug = getSlugFromMatch(relPath)
    const cityDataDir = path.join(SOURCE_ROOT, path.dirname(relPath))

    try {
      const payload = await buildCityPayload(cityDataDir)
      if (slug === 'nyc') {
        normalizeNycSirExpressGeometry(payload)
      }
      payloadsBySlug.set(slug, payload)
      written += await writePayloadFiles(slug, payload)
    } catch (err) {
      console.warn(`Skipping ${slug}: ${err.message}`)
    }
  }

  try {
    const registryRaw = await fs.readFile(MINI_CITY_REGISTRY_PATH, 'utf-8')
    const registry = JSON.parse(registryRaw)
    const parents = Array.isArray(registry?.parents) ? registry.parents : []

    for (const parent of parents) {
      const parentSlug = parent?.parentSlug
      const children = Array.isArray(parent?.children) ? parent.children : []
      if (!parentSlug || children.length === 0) {
        continue
      }

      const parentPayload =
        payloadsBySlug.get(parentSlug) ??
        (parent?.parentPath
          ? await buildParentPayloadFromRegistryPath(parent.parentPath).catch(() => null)
          : null)
      if (!parentPayload) {
        console.warn(`Skipping mini cities for ${parentSlug}: missing parent payload`)
        continue
      }

      if (!payloadsBySlug.has(parentSlug)) {
        payloadsBySlug.set(parentSlug, parentPayload)
        written += await writePayloadFiles(parentSlug, parentPayload)
      }

      const nycLirrGrandCentralBranchSegments =
        parentSlug === 'nyc'
          ? await loadNycLirrGrandCentralBranchSegments().catch(() => [])
          : []

      for (const child of children) {
        const childSlug = child?.slug
        const includeLines = Array.isArray(child?.includeLines)
          ? child.includeLines
          : []
        if (!childSlug || includeLines.length === 0) {
          continue
        }

        const payload =
          childSlug === 'nyc-lirr'
            ? removeNycLirrGrandCentralTerminalRoutes(
                filterPayloadByLines(parentPayload, includeLines),
                nycLirrGrandCentralBranchSegments,
              )
            : filterPayloadByLines(parentPayload, includeLines)
        const destPath = path.join(DEST_ROOT, `${childSlug}.json`)
        await fs.writeFile(destPath, JSON.stringify(payload))
        written++
      }
    }
  } catch (err) {
    console.warn(`Skipping mini-city export: ${err.message}`)
  }

  console.log(`Exported ${written} city data files to ${DEST_ROOT}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

import { Metadata } from 'next'
import type { MapboxOptions } from 'mapbox-gl'
import { Config, Line, LineGroup } from '@/lib/types'
import linesData from './data/lines.json'

export const LINES = linesData as { [name: string]: Line }

export const LINE_GROUPS: LineGroup[] = [
  {
    title: 'Pyongyang Tram',
    items: [{ type: 'lines', lines: ['PYT1', 'PYT2', 'PYT3', 'PYT4'] }],
  },
]

export const METADATA: Metadata = {
  icons: {
    icon: '/api/city-icon/pyongyang-tram',
    apple: '/api/city-icon/pyongyang-tram',
  },
  title: 'Pyongyang Tram Memory',
  description: 'How many Pyongyang Tram stations can you name from memory?',
  openGraph: {
    title: 'Pyongyang Tram Memory',
    description: 'How many Pyongyang Tram stations can you name from memory?',
    type: 'website',
    locale: 'ko_KP',
    url: 'https://metro-memory.xyz/asia/north-korea/pyongyang-tram',
  },
}

export const MAP_CONFIG: MapboxOptions = {
  container: 'map',
  style: 'mapbox://styles/benjamintd/cls31ijdo010o01plcpzag11d',
  bounds: [[125.64, 38.96], [125.8, 39.08]],
  maxBounds: [[125.52, 38.84], [125.92, 39.2]],
  minZoom: 9,
  fadeDuration: 50,
}

export const CITY_NAME = 'pyongyang-tram'

export const LOCALE = 'en'

export const MAP_FROM_DATA = true

const config: Config = {
  MAP_FROM_DATA,
  LOCALE,
  CITY_NAME,
  MAP_CONFIG,
  METADATA,
  LINES,
  LINE_GROUPS,
}

export default config

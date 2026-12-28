import { Metadata } from 'next'
import type { MapboxOptions } from 'mapbox-gl'
import { Config, Line, LineGroup } from '@/lib/types'
import linesData from './data/lines.json'

export const LINES = linesData as { [name: string]: Line }

export const LINE_GROUPS: LineGroup[] = [
  {
    title: 'China High-Speed Railway',
    items: [{ type: 'lines', lines: Object.keys(LINES).filter((id) => !id.startsWith('CN')) }],
  },
  {
    title: 'China Conventional Railway',
    items: [{ type: 'lines', lines: Object.keys(LINES).filter((id) => id.startsWith('CN')) }],
  },
]

export const METADATA: Metadata = {
  icons: {
    icon: '/api/city-icon/china-railway',
    apple: '/api/city-icon/china-railway',
  },
  title: 'China Railway – All Stations Memory',
  description: 'How many high-speed, conventional and freight stations across China can you name from memory?',
  openGraph: {
    title: 'China Railway – All Stations Memory',
    description: 'How many high-speed, conventional and freight stations across China can you name from memory?',
    type: 'website',
    locale: 'zh_CN',
    url: 'https://metro-memory.xyz/asia/china/china-railway',
  },
}

export const MAP_CONFIG: MapboxOptions = {
  container: 'map',
  style: 'mapbox://styles/benjamintd/cls31ijdo010o01plcpzag11d',
  bounds: [
    [75.6, 18.0],
    [134.9, 53.4],
  ],
  maxBounds: [
    [73.448, 8.744],
    [145.161, 57.276],
  ],
  minZoom: 3.5,
  fadeDuration: 50,
}

export const CITY_NAME = 'china-railway'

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

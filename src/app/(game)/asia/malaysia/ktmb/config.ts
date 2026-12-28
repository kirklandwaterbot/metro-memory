import { Metadata } from 'next'
import type { MapboxOptions } from 'mapbox-gl'
import { Config, Line, LineGroup } from '@/lib/types'
import linesData from './data/lines.json'

export const LINES = linesData as { [name: string]: Line }

export const LINE_GROUPS: LineGroup[] = [
  {
    title: 'KTM Intercity, ETS & Shuttle',
    items: [{ type: 'lines', lines: ['KTM1', 'KTM2', 'KTM7'] }],
  },
  {
    title: 'KTM Komuter',
    items: [{ type: 'lines', lines: ['KTM3', 'KTM4', 'KTM5', 'KTM6'] }],
  },
]

export const METADATA: Metadata = {
  icons: {
    icon: '/api/city-icon/ktmb',
    apple: '/api/city-icon/ktmb',
  },
  title: 'KTMB Memory',
  description: 'How many KTMB stations can you name from memory?',
  openGraph: {
    title: 'KTMB Memory',
    description: 'How many KTMB stations can you name from memory?',
    type: 'website',
    locale: 'ms_MY',
    url: 'https://metro-memory.xyz/asia/malaysia/ktmb',
  },
}

export const MAP_CONFIG: MapboxOptions = {
  container: 'map',
  style: 'mapbox://styles/benjamintd/cls31ijdo010o01plcpzag11d',
  bounds: [[99.9, 1.3], [103.95, 6.8]],
  maxBounds: [[96.9, -1.7], [106.95, 9.8]],
  minZoom: 5,
  fadeDuration: 50,
}

export const CITY_NAME = 'ktmb'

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

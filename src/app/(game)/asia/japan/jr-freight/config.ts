import { Metadata } from 'next'
import type { MapboxOptions } from 'mapbox-gl'
import { Config, Line, LineGroup } from '@/lib/types'
import linesData from './data/lines.json'

export const LINES = linesData as { [name: string]: Line }

export const LINE_GROUPS: LineGroup[] = [
  {
    title: 'JR Freight (JR貨物)',
    items: [{ type: 'lines', lines: ['JRF01', 'JRF02', 'JRF03', 'JRF04', 'JRF05', 'JRF06'] }],
  },
]

export const METADATA: Metadata = {
  icons: {
    icon: '/api/city-icon/jr-freight',
    apple: '/api/city-icon/jr-freight',
  },
  title: 'JR Freight Terminals Memory',
  description: 'How many JR Freight terminals can you name from memory?',
  openGraph: {
    title: 'JR Freight Terminals Memory',
    description: 'How many JR Freight terminals can you name from memory?',
    type: 'website',
    locale: 'ja_JP',
    url: 'https://metro-memory.xyz/asia/japan/jr-freight',
  },
}

export const MAP_CONFIG: MapboxOptions = {
  container: 'map',
  style: 'mapbox://styles/benjamintd/cls31ijdo010o01plcpzag11d',
  bounds: [[129, 30.8], [146, 45.7]],
  maxBounds: [[126, 27.8], [149, 48.7]],
  minZoom: 3,
  fadeDuration: 50,
}

export const CITY_NAME = 'jr-freight'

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

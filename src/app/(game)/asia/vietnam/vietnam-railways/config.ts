import { Metadata } from 'next'
import type { MapboxOptions } from 'mapbox-gl'
import { Config, Line, LineGroup } from '@/lib/types'
import linesData from './data/lines.json'

export const LINES = linesData as { [name: string]: Line }

export const LINE_GROUPS: LineGroup[] = [
  {
    title: 'Vietnam Railways',
    items: [{ type: 'lines', lines: ['VNR1', 'VNR2', 'VNR3', 'VNR4', 'VNR5', 'VNR6', 'VNR7', 'VNR8', 'VNR9', 'VNR10'] }],
  },
]

export const METADATA: Metadata = {
  icons: {
    icon: '/api/city-icon/vietnam-railways',
    apple: '/api/city-icon/vietnam-railways',
  },
  title: 'Vietnam Railways Memory',
  description: 'How many Vietnam Railways stations can you name from memory?',
  openGraph: {
    title: 'Vietnam Railways Memory',
    description: 'How many Vietnam Railways stations can you name from memory?',
    type: 'website',
    locale: 'vi_VN',
    url: 'https://metro-memory.xyz/asia/vietnam/vietnam-railways',
  },
}

export const MAP_CONFIG: MapboxOptions = {
  container: 'map',
  style: 'mapbox://styles/benjamintd/cls31ijdo010o01plcpzag11d',
  bounds: [[103.6, 10.6], [109.7, 22.7]],
  maxBounds: [[100.6, 7.6], [112.7, 25.7]],
  minZoom: 4,
  fadeDuration: 50,
}

export const CITY_NAME = 'vietnam-railways'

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

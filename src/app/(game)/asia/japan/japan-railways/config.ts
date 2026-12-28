import { Metadata } from 'next'
import type { MapboxOptions } from 'mapbox-gl'
import { Config, Line, LineGroup } from '@/lib/types'
import linesData from './data/lines.json'

export const LINES = linesData as { [name: string]: Line }

export const LINE_GROUPS: LineGroup[] = [
  {
    title: 'JR Hokkaido (JR北海道)',
    items: [{ type: 'lines', lines: ['JRH001', 'JRH002', 'JRH003', 'JRH004', 'JRH005', 'JRH006', 'JRH007', 'JRH008', 'JRH009', 'JRH010', 'JRH012', 'JRH013', 'JRH014'] }],
  },
  {
    title: 'JR East (JR東日本)',
    items: [{ type: 'lines', lines: ['JRE001', 'JRE002', 'JRE003', 'JRE004', 'JRE005', 'JRE006', 'JRE007', 'JRE008', 'JRE009', 'JRE010', 'JRE011', 'JRE012', 'JRE013', 'JRE014', 'JRE015', 'JRE016', 'JRE017', 'JRE018', 'JRE019', 'JRE020', 'JRE021', 'JRE022', 'JRE023', 'JRE024', 'JRE025', 'JRE026', 'JRE027', 'JRE028', 'JRE029', 'JRE030', 'JRE031', 'JRE032', 'JRE033', 'JRE034', 'JRE035', 'JRE036', 'JRE037', 'JRE038', 'JRE039', 'JRE040', 'JRE041', 'JRE042', 'JRE043', 'JRE044', 'JRE045', 'JRE046', 'JRE047', 'JRE048', 'JRE049', 'JRE050', 'JRE051', 'JRE052', 'JRE053', 'JRE054', 'JRE055', 'JRE056', 'JRE057', 'JRE058', 'JRE059', 'JRE060', 'JRE061', 'JRE062', 'JRE063', 'JRE064', 'JRE065', 'JRE066', 'JRE067', 'JRE068', 'JRE069'] }],
  },
  {
    title: 'JR Central (JR東海)',
    items: [{ type: 'lines', lines: ['JRC001', 'JRC002', 'JRC003', 'JRC004', 'JRC005', 'JRC006', 'JRC007', 'JRC008', 'JRC009', 'JRC010', 'JRC011', 'JRC012', 'JRC013'] }],
  },
  {
    title: 'JR West (JR西日本)',
    items: [{ type: 'lines', lines: ['JRW001', 'JRW002', 'JRW003', 'JRW004', 'JRW005', 'JRW006', 'JRW007', 'JRW008', 'JRW009', 'JRW010', 'JRW011', 'JRW012', 'JRW013', 'JRW014', 'JRW015', 'JRW016', 'JRW017', 'JRW018', 'JRW019', 'JRW020', 'JRW021', 'JRW022', 'JRW023', 'JRW024', 'JRW025', 'JRW026', 'JRW027', 'JRW028', 'JRW029', 'JRW030', 'JRW031', 'JRW032', 'JRW033', 'JRW034', 'JRW035', 'JRW036', 'JRW037', 'JRW038', 'JRW039', 'JRW040', 'JRW041', 'JRW042', 'JRW043', 'JRW044', 'JRW045', 'JRW046', 'JRW047', 'JRW048', 'JRW049', 'JRW050', 'JRW051'] }],
  },
  {
    title: 'JR Shikoku (JR四国)',
    items: [{ type: 'lines', lines: ['JRS001', 'JRS002', 'JRS003', 'JRS004', 'JRS005', 'JRS006', 'JRS007', 'JRS008', 'JRS009'] }],
  },
  {
    title: 'JR Kyushu (JR九州)',
    items: [{ type: 'lines', lines: ['JRK001', 'JRK002', 'JRK003', 'JRK004', 'JRK005', 'JRK006', 'JRK007', 'JRK008', 'JRK009', 'JRK010', 'JRK011', 'JRK012', 'JRK013', 'JRK014', 'JRK015', 'JRK016', 'JRK017', 'JRK018', 'JRK019', 'JRK020', 'JRK021', 'JRK022', 'JRK023'] }],
  },
  {
    title: 'JR Freight (JR貨物)',
    items: [{ type: 'lines', lines: ['JRF01', 'JRF02', 'JRF03', 'JRF04', 'JRF05', 'JRF06'] }],
  },
]

export const METADATA: Metadata = {
  icons: {
    icon: '/api/city-icon/japan-railways',
    apple: '/api/city-icon/japan-railways',
  },
  title: 'Japan Railways Memory',
  description: 'How many Japan Railways stations can you name from memory?',
  openGraph: {
    title: 'Japan Railways Memory',
    description: 'How many Japan Railways stations can you name from memory?',
    type: 'website',
    locale: 'ja_JP',
    url: 'https://metro-memory.xyz/asia/japan/japan-railways',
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

export const CITY_NAME = 'japan-railways'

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

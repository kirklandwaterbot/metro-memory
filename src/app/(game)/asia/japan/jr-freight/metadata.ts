import type { Metadata } from 'next'
import { withCityAssetMetadata } from '@/lib/cityAssets'

export const metadata: Metadata = withCityAssetMetadata('jr-freight', {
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
})

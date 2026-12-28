import type { Metadata } from 'next'
import { withCityAssetMetadata } from '@/lib/cityAssets'

export const metadata: Metadata = withCityAssetMetadata('ktmb', {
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
})

import type { Metadata } from 'next'
import { withCityAssetMetadata } from '@/lib/cityAssets'

export const metadata: Metadata = withCityAssetMetadata('pyongyang-tram', {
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
})

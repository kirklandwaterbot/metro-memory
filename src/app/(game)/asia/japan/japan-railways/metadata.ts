import type { Metadata } from 'next'
import { withCityAssetMetadata } from '@/lib/cityAssets'

export const metadata: Metadata = withCityAssetMetadata('japan-railways', {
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
})
